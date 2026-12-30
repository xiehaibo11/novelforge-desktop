import { useState } from 'react';
import type { LaunchFromBlueprintRequest } from '@shared/types';
import type { WriterStudioShared, ChapterListActions, ProjectActions } from './writerStudioTypes';
import { buildNextOutlineRequest, replaceWith } from './writerStudioHelpers';

export function useWriterProjectActions(ctx: WriterStudioShared & ChapterListActions): ProjectActions {
  const [savingWriterSkills, setSavingWriterSkills] = useState<boolean>(false);
  const {
    api, project, chapters, characters, foreshadows, onLaunchFromBlueprint, onResetProjectMemory, onSelectChapterId, onProjectUpdated,
    onNotify, isMountedRef, projectIdRef, useLlm, setShowLaunchModal, setLaunchingBp, setGeneratingNextOutline,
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

  function handleOpenExternalUrl(url: string): void {
    void api.openExternalUrl(url);
  }
  async function handleTriggerResetMemory(forceDirect = false): Promise<void> {
    if (!onResetProjectMemory) return;
    if (!forceDirect && chapters.length > 0 && !confirmingResetMemory) {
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
    const originProjectId = projectIdRef.current;
    setGeneratingNextOutline(true);
    try {
      const draft = isDirty ? buildUpdatedActiveChapter() : null;
      const baseList = draft ? replaceWith(draft)(chapters) : chapters;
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
          useLlm,
        }),
      );
      if (!isMountedRef.current) return;
      if (res.ok) {
        const created = res.data.chapter;
        const ok = await persistChapterList(
          (latest) => [...(draft ? replaceWith(draft)(latest) : latest), created],
          `已自动续推「${created.title}」四拍细纲（${res.data.modeUsed === 'llm' ? 'LLM' : '本地引擎'}）`,
          originProjectId,
        );
        if (ok && projectIdRef.current === originProjectId) {
          onSelectChapterId(created.id);
        }
        if (res.data.warning) {
          onNotify(res.data.warning, 'info');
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
    handleOpenExternalUrl,
    handleTriggerResetMemory,
    handleGenerateNextOutline,
    handleConfirmBlueprintLaunch,
  };
}
