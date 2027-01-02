import { useRef } from 'react';
import { invalidateInheritedSummary, reconcileChapterEvents } from '@shared/chapterMemory';
import type { ChapterItem } from '@shared/types';
import { compileBookTxt, compileBookMarkdown, createPlaceholderChapter, replaceWith } from './writerStudioHelpers';
import type { WriterStudioShared, ChapterListActions } from './writerStudioTypes';
import { formatChapterTitle, sanitizeChapterTitleBody } from '@shared/chapterTitle';

export function useChapterListActions(ctx: WriterStudioShared): ChapterListActions {
  const {
    api, project, chapters, characters, foreshadows, fusionHistory, onSelectChapterId, onChaptersSaved,
    onSendChapterToDeAi, onNotify, isMountedRef, projectIdRef, activeChapter, draftChapterId, generatingChapterIdRef, activeChapterIdRef, lastSentDraftRef, setDraftTitle, draftTitle, draftStatus, draftHook,
    draftConflict, draftPayoff, draftMeme, draftSceneBeats, draftContent, setSavingChapter, writingChapterId, setExportingType,
    chaptersRef, isDirty, selectedImportBlueprint,
  } = ctx;
  const saveQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  function buildUpdatedActiveChapter(): ChapterItem | null {
    if (!activeChapter) return null;
    if (draftChapterId !== activeChapter.id) return activeChapter;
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
    return invalidateInheritedSummary(activeChapter, next);
  }

  function persistChapterList(
    next: ChapterItem[] | ((latest: ChapterItem[]) => ChapterItem[]),
    successMsg?: string,
    targetProjectId?: string,
  ): Promise<boolean> {
    // 排队时固定作品，避免执行时误用已经切换到的另一本书。
    const bookId = targetProjectId ?? project.id;
    const job = saveQueueRef.current.then(() => saveChapterList(next, successMsg, bookId));
    saveQueueRef.current = job;
    return job;
  }

  async function saveChapterList(
    next: ChapterItem[] | ((latest: ChapterItem[]) => ChapterItem[]),
    successMsg: string | undefined,
    saveProjectId: string,
  ): Promise<boolean> {
    // 排队期间换了书：手上的最新列表已经是另一本的，不能拿来改
    if (typeof next === 'function' && projectIdRef.current !== saveProjectId) return false;
    setSavingChapter(true);
    try {
      const res = await api.saveChapters(typeof next === 'function' ? next(chaptersRef.current) : next, saveProjectId);
      if (!isMountedRef.current) return false;
      if (res.ok) {
        if (projectIdRef.current === saveProjectId) {
          const ledger = ctx.storyLedgerRef.current;
          ctx.storyLedgerRef.current = reconcileChapterEvents(ledger, chaptersRef.current, res.data);
          chaptersRef.current = res.data;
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

  /** 并入正在看的这一章没保存的改动；AI 正在写的章除外，那是写到一半的正文 */
  function withDraft(latest: ChapterItem[]): ChapterItem[] {
    const updated = isDirty && generatingChapterIdRef.current !== activeChapter?.id ? buildUpdatedActiveChapter() : null;
    return updated ? replaceWith(updated)(latest) : latest;
  }

  async function handleSaveCurrentChapter(): Promise<void> {
    const updated = buildUpdatedActiveChapter();
    if (!updated) return;
    if (generatingChapterIdRef.current === updated.id) {
      onNotify('AI 正在写这一章，写完会自动保存', 'info');
      return;
    }
    lastSentDraftRef.current = updated;
    if (!(await persistChapterList(replaceWith(updated), `已保存 ${updated.title}`))) return;
    // 标题保存时会整理格式，编辑器跟着换成存下来的样子
    const stored = chaptersRef.current.find((ch) => ch.id === updated.id);
    if (stored && activeChapterIdRef.current === stored.id) setDraftTitle((now) => (now === draftTitle ? stored.title : now));
  }

  async function handleDismissFactDoubts(): Promise<void> {
    await persistChapterList((latest) => withDraft(latest).map((ch) => (ch.id === activeChapter?.id ? { ...ch, factDoubts: undefined } : ch)));
  }

  async function handleSwitchChapter(targetId: string): Promise<void> {
    if (targetId === activeChapter?.id) return;
    if (isDirty && generatingChapterIdRef.current !== activeChapter?.id && !(await persistChapterList(withDraft))) return;
    onSelectChapterId(targetId);
  }

  async function handleAddChapter(): Promise<void> {
    if (writingChapterId !== null) {
      onNotify('AI 正在写作，点「停止」后再新建章节', 'info');
      return;
    }
    const nextNo = chaptersRef.current.length + 1;
    const prevVolume = chaptersRef.current[chaptersRef.current.length - 1]?.volumeName;
    const created = createPlaceholderChapter(nextNo, prevVolume);
    const ok = await persistChapterList((latest) => [...withDraft(latest), created], `已新建第 ${nextNo} 章`);
    if (ok) {
      onSelectChapterId(created.id);
    }
  }

  async function handleDeleteChapter(chapterIds: readonly string[]): Promise<void> {
    if (writingChapterId !== null) {
      onNotify('AI 正在写作，点「停止」后再删除章节', 'info');
      return;
    }
    const doomed = new Set(chapterIds);
    const remaining = chaptersRef.current.filter((ch) => !doomed.has(ch.id));
    const removed = chaptersRef.current.length - remaining.length;
    if (removed === 0) return;
    const ok = await persistChapterList(
      (latest) => latest.filter((ch) => !doomed.has(ch.id)),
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
    const existingTitles = new Set(chapters.map((c) => sanitizeChapterTitleBody(c.title)));
    const nextBeat = latest.goldenThreeChapters.find(
      (beat) => !existingTitles.has(sanitizeChapterTitleBody(beat.title)),
    );
    if (!nextBeat) {
      onNotify('最新融书蓝图的全部细纲章节均已导入过', 'info');
      return;
    }
    const chapterNo = chapters.length + 1;
    const inheritedVolume = nextBeat.volumeName?.trim() || chapters[chapters.length - 1]?.volumeName?.trim();
    const created: ChapterItem = {
      id: `ch-bp-${Date.now()}-${nextBeat.chapterNo}-${Math.random().toString(36).slice(2, 5)}`,
      chapterNo,
      // 序号以导入后的真实章节号为准，蓝图里的「第1章」导到第 5 章时不能还叫第 1 章
      title: formatChapterTitle(chapterNo, nextBeat.title),
      ...(inheritedVolume ? { volumeName: inheritedVolume } : {}),
      outlineHook: nextBeat.hook,
      outlineConflict: nextBeat.conflict,
      outlinePayoff: nextBeat.payoff,
      memeLine: nextBeat.memeLine,
      content: '',
      status: 'outline',
      updatedAt: new Date().toISOString(),
    };
    const ok = await persistChapterList(
      (latestList) => [...withDraft(latestList), created],
      `已导入第 ${chapterNo} 章细纲（逐章递进：写完本章后再续推下一章）`,
    );
    if (ok) {
      onSelectChapterId(created.id);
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
    if (isDirty) await persistChapterList(replaceWith(current));
    onSendChapterToDeAi(current);
  }

  return {
    buildUpdatedActiveChapter,
    persistChapterList,
    handleSaveCurrentChapter,
    handleSwitchChapter,
    handleDismissFactDoubts,
    handleAddChapter,
    handleDeleteChapter,
    handleImportFromBlueprint,
    handleExportBook,
    handleSendToDeAi,
  };
}
