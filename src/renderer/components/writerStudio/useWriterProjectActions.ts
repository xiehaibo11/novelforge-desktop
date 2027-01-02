import { priorHold } from '@shared/chapterIntegrity';
import { useEffect, useRef, useState } from 'react';
import type { LaunchFromBlueprintRequest, WritingWeightConfig } from '@shared/types';
import type { WriterStudioShared, ChapterListActions, ProjectActions } from './writerStudioTypes';
import { buildNextOutlineRequest, replaceWith } from './writerStudioHelpers';

export function useWriterProjectActions(ctx: WriterStudioShared & ChapterListActions): ProjectActions {
  const [savingWriterSkills, setSavingWriterSkills] = useState<boolean>(false);
  const [savingWritingWeights, setSavingWritingWeights] = useState<boolean>(false);
  const {
    api, project, chapters, characters, foreshadows, onLaunchFromBlueprint, onResetProjectMemory, onSelectChapterId, onProjectUpdated,
    onNotify, isMountedRef, projectIdRef, setShowLaunchModal, setLaunchingBp, setGeneratingNextOutline,
    premiseDraft, ledgerDraft, writingChapterId, confirmingResetMemory, setConfirmingResetMemory, setResettingMemory, isDirty, buildUpdatedActiveChapter,
    persistChapterList, handleImportFromBlueprint,
  } = ctx;

  async function handleSaveWriterSkills(
    nextIds: string[] | undefined,
    doneMessage: string,
  ): Promise<void> {
    const originId = project.id;
    setSavingWriterSkills(true);
    try {
      const res = await api.updateProject({ writerSkillIds: nextIds ?? null }, originId);
      if (!isMountedRef.current || projectIdRef.current !== originId) return;
      if (res.ok) {
        onProjectUpdated?.(res.data);
        onNotify(doneMessage, 'success');
      } else {
        onNotify(`保存技能选择失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) setSavingWriterSkills(false);
    }
  }

  async function handleSaveWritingWeights(
    next: WritingWeightConfig | undefined,
    doneMessage: string,
  ): Promise<void> {
    const originId = project.id;
    setSavingWritingWeights(true);
    try {
      const res = await api.updateProject({ writingWeights: next ?? null }, originId);
      if (!isMountedRef.current || projectIdRef.current !== originId) return;
      if (res.ok) {
        onProjectUpdated?.(res.data);
        onNotify(doneMessage, 'success');
      } else {
        onNotify(`保存写作权重失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) setSavingWritingWeights(false);
    }
  }

  function handleOpenExternalUrl(url: string): void {
    void api.openExternalUrl(url);
  }
  // 确认只对同一作品有效，切书后不能把旧确认用到新书。
  const resetTarget = useRef<string | null>(null);
  useEffect(() => {
    resetTarget.current = null;
    setConfirmingResetMemory(false);
  }, [project.id, setConfirmingResetMemory]);

  async function handleTriggerResetMemory(forceDirect = false): Promise<void> {
    if (!onResetProjectMemory) return;
    if (projectIdRef.current !== project.id) return;
    if (!forceDirect && chapters.length > 0 && (!confirmingResetMemory || resetTarget.current !== project.id)) {
      resetTarget.current = project.id;
      setConfirmingResetMemory(true);
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setConfirmingResetMemory(false);
        }
      }, 4500);
      return;
    }
    setConfirmingResetMemory(false);
    setResettingMemory(true);
    try {
      await onResetProjectMemory();
    } finally {
      if (isMountedRef.current) {
        setResettingMemory(false);
      }
    }
  }

  async function handleGenerateNextOutline(): Promise<void> {
    if (writingChapterId !== null) {
      onNotify('AI 正在写作，点「停止」后再续推下一章细纲', 'info');
      return;
    }
    const draft = isDirty ? buildUpdatedActiveChapter() : null;
    const baseList = draft ? replaceWith(draft)(chapters) : chapters;
    const blocked = priorHold(baseList, Number.POSITIVE_INFINITY);
    if (blocked) {
      onNotify(blocked, 'error');
      return;
    }
    const lastChapter = baseList[baseList.length - 1];
    if (lastChapter && lastChapter.content.trim().length === 0) {
      onNotify(
        `请先写完第 ${lastChapter.chapterNo} 章正文，再续推下一章（逐章递进，确保下一章标题与剧情紧扣已写实况）`,
        'info',
      );
      return;
    }
    const originProjectId = projectIdRef.current;
    setGeneratingNextOutline(true);
    try {
      const nextNo = baseList.length + 1;
      const res = await api.generateNextChapterOutline(
        buildNextOutlineRequest({
          chapterNo: nextNo,
          priorChapters: baseList,
          project,
          premise: premiseDraft,
          characters,
          foreshadows,
          storyLedger: ledgerDraft,
        }),
      );
      if (!isMountedRef.current) return;
      if (res.ok) {
        const inheritedVolume = lastChapter?.volumeName?.trim();
        const created =
          !res.data.chapter.volumeName?.trim() && inheritedVolume
            ? { ...res.data.chapter, volumeName: inheritedVolume }
            : res.data.chapter;
        const ok = await persistChapterList(
          (latest) => [...(draft ? replaceWith(draft)(latest) : latest), created],
          `已自动续推「${created.title}」四拍细纲`,
          originProjectId,
        );
        if (ok && projectIdRef.current === originProjectId) {
          onSelectChapterId(created.id);
        }
      } else {
        onNotify(`续推下一章细纲失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (isMountedRef.current) {
        onNotify(err instanceof Error ? err.message : '续推下一章细纲异常', 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setGeneratingNextOutline(false);
      }
    }
  }

  async function handleConfirmBlueprintLaunch(
    req: LaunchFromBlueprintRequest,
    autoStartWrite: boolean,
  ): Promise<void> {
    if (!onLaunchFromBlueprint) {
      await handleImportFromBlueprint();
      setShowLaunchModal(false);
      return;
    }
    setLaunchingBp(true);
    try {
      await onLaunchFromBlueprint(req, autoStartWrite);
      if (isMountedRef.current) {
        setShowLaunchModal(false);
      }
    } finally {
      if (isMountedRef.current) {
        setLaunchingBp(false);
      }
    }
  }


  return {
    savingWriterSkills,
    handleSaveWriterSkills,
    savingWritingWeights,
    handleSaveWritingWeights,
    handleOpenExternalUrl,
    handleTriggerResetMemory,
    handleGenerateNextOutline,
    handleConfirmBlueprintLaunch,
  };
}
