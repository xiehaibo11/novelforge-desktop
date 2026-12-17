import type { ChapterItem } from '@shared/types';
import { compileBookTxt, compileBookMarkdown } from './writerStudioHelpers';
import type { WriterStudioShared, ChapterListActions } from './writerStudioTypes';

export function useChapterListActions(ctx: WriterStudioShared): ChapterListActions {
  const {
    api, project, chapters, characters, foreshadows, fusionHistory, onSelectChapterId, onChaptersSaved,
    onSendChapterToDeAi, onNotify, isMountedRef, projectIdRef, activeChapter, draftTitle, draftStatus, draftHook,
    draftConflict, draftPayoff, draftMeme, draftSceneBeats, draftContent, setSavingChapter, generatingMode, setExportingType,
    chaptersRef, isDirty, selectedImportBlueprint,
  } = ctx;
  function buildUpdatedActiveChapter(): ChapterItem | null {
    if (!activeChapter) return null;
    const next: ChapterItem = {
      ...activeChapter,
      title: draftTitle.trim() || `第${activeChapter.chapterNo}章`,
      status: draftStatus,
      outlineHook: draftHook,
      outlineConflict: draftConflict,
      outlinePayoff: draftPayoff,
      memeLine: draftMeme,
      content: draftContent,
      updatedAt: new Date().toISOString(),
    };
    if (draftSceneBeats.length > 0) {
      next.sceneBeats = draftSceneBeats;
    } else {
      delete next.sceneBeats;
    }
    return next;
  }

  async function persistChapterList(
    nextList: ChapterItem[],
    successMsg?: string,
    targetProjectId?: string,
  ): Promise<boolean> {
    const saveProjectId = targetProjectId ?? projectIdRef.current;
    setSavingChapter(true);
    try {
      const res = await api.saveChapters(nextList, saveProjectId);
      if (!isMountedRef.current) return false;
      if (res.ok) {
        if (projectIdRef.current === saveProjectId) {
          onChaptersSaved(res.data);
        }
        if (successMsg) {
          onNotify(successMsg, 'success');
        }
        return true;
      }
      onNotify(`保存章节失败：${res.error.message}`, 'error');
      return false;
    } catch (err: unknown) {
      if (isMountedRef.current) {
        onNotify(err instanceof Error ? err.message : '保存章节异常', 'error');
      }
      return false;
    } finally {
      if (isMountedRef.current) {
        setSavingChapter(false);
      }
    }
  }

  async function handleSaveCurrentChapter(): Promise<void> {
    const updated = buildUpdatedActiveChapter();
    if (!updated) return;
    const nextList = chapters.map((ch) => (ch.id === updated.id ? updated : ch));
    await persistChapterList(nextList, `已保存 ${updated.title}`);
  }

  async function handleSwitchChapter(targetId: string): Promise<void> {
    if (targetId === activeChapter?.id) return;
    if (generatingMode !== null) {
      onNotify('当前正在四幕生成本章正文，请等待完成后再切换章节', 'info');
      return;
    }
    if (isDirty) {
      const updated = buildUpdatedActiveChapter();
      if (updated) {
        const nextList = chaptersRef.current.map((ch) => (ch.id === updated.id ? updated : ch));
        if (!(await persistChapterList(nextList))) return;
      }
    }
    onSelectChapterId(targetId);
  }

  async function handleAddChapter(): Promise<void> {
    if (generatingMode !== null) {
      onNotify('当前正在生成本章正文，请等待完成后再新建章节', 'info');
      return;
    }
    const baseList = isDirty
      ? chaptersRef.current.map((ch) => (ch.id === activeChapter?.id ? buildUpdatedActiveChapter() ?? ch : ch))
      : [...chaptersRef.current];
    const nextNo = baseList.length + 1;
    const created: ChapterItem = {
      id: `ch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      chapterNo: nextNo,
      title: `第${nextNo}章：新章节待拟标题`,
      outlineHook: '',
      outlineConflict: '',
      outlinePayoff: '',
      memeLine: '',
      content: '',
      status: 'outline',
      updatedAt: new Date().toISOString(),
    };
    const ok = await persistChapterList([...baseList, created], `已新建第 ${nextNo} 章`);
    if (ok) {
      onSelectChapterId(created.id);
    }
  }

  async function handleDeleteChapter(chapterIds: readonly string[]): Promise<void> {
    if (generatingMode !== null) {
      onNotify('当前正在生成本章正文，暂不可删除章节', 'info');
      return;
    }
    const doomed = new Set(chapterIds);
    const remaining = chaptersRef.current.filter((ch) => !doomed.has(ch.id));
    const removed = chaptersRef.current.length - remaining.length;
    if (removed === 0) return;
    const ok = await persistChapterList(
      remaining,
      remaining.length === 0
        ? `已删除 ${removed} 章，目录已清空，可随时新建空白章或导入融书蓝图`
        : `已删除 ${removed} 章`,
    );
    if (ok && activeChapter && doomed.has(activeChapter.id)) {
      onSelectChapterId(remaining[0]?.id ?? null);
    }
  }

  async function handleImportFromBlueprint(): Promise<void> {
    const latest = selectedImportBlueprint ?? fusionHistory[0];
    if (!latest || latest.goldenThreeChapters.length === 0) {
      onNotify('请先在「拆书与融书台」生成至少一份融书蓝图', 'error');
      return;
    }
    const existingTitles = new Set(chapters.map((c) => c.title.trim()));
    const baseList = isDirty
      ? chapters.map((ch) => (ch.id === activeChapter?.id ? buildUpdatedActiveChapter() ?? ch : ch))
      : [...chapters];
    const additions: ChapterItem[] = [];
    for (const beat of latest.goldenThreeChapters) {
      if (existingTitles.has(beat.title.trim())) {
        continue;
      }
      additions.push({
        id: `ch-bp-${Date.now()}-${beat.chapterNo}-${Math.random().toString(36).slice(2, 5)}`,
        chapterNo: baseList.length + additions.length + 1,
        title: beat.title,
        outlineHook: beat.hook,
        outlineConflict: beat.conflict,
        outlinePayoff: beat.payoff,
        memeLine: beat.memeLine,
        content: '',
        status: 'outline',
        updatedAt: new Date().toISOString(),
      });
    }
    if (additions.length === 0) {
      onNotify('最新融书蓝图的全部细纲章节均已导入过', 'info');
      return;
    }
    const ok = await persistChapterList(
      [...baseList, ...additions],
      `已从融书蓝图一键导入 ${additions.length} 个细纲章节`,
    );
    if (ok && additions[0]) {
      onSelectChapterId(additions[0].id);
    }
  }

  async function handleExportBook(ext: 'txt' | 'md'): Promise<void> {
    const mergedChapters = isDirty
      ? chapters.map((ch) => (ch.id === activeChapter?.id ? buildUpdatedActiveChapter() ?? ch : ch))
      : chapters;
    setExportingType(ext);
    try {
      const safeTitle = project.title.replace(/[《》\\/:*?"<>|]/g, '').trim() || '小说整书';
      const content =
        ext === 'txt'
          ? compileBookTxt(project, mergedChapters)
          : compileBookMarkdown(project, mergedChapters, characters, foreshadows);
      const res = await api.exportTextFile({
        defaultFileName: `${safeTitle}-${ext === 'txt' ? '整书合集' : '设定与正文全集'}.${ext}`,
        content,
        extension: ext,
      });
      if (!isMountedRef.current) return;
      if (!res.ok) {
        onNotify(`导出失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(`已导出全书至 ${res.data.savedPath}`, 'success');
      }
    } finally {
      if (isMountedRef.current) {
        setExportingType(null);
      }
    }
  }

  async function handleSendToDeAi(): Promise<void> {
    const current = buildUpdatedActiveChapter();
    if (!current || !current.content.trim()) {
      onNotify('当前章节暂无正文，请先扩写或撰写后再送去 AI 味检测', 'error');
      return;
    }
    if (isDirty) {
      const nextList = chapters.map((ch) => (ch.id === current.id ? current : ch));
      await persistChapterList(nextList);
    }
    onSendChapterToDeAi(current);
  }

  return {
    buildUpdatedActiveChapter,
    persistChapterList,
    handleSaveCurrentChapter,
    handleSwitchChapter,
    handleAddChapter,
    handleDeleteChapter,
    handleImportFromBlueprint,
    handleExportBook,
    handleSendToDeAi,
  };
}
