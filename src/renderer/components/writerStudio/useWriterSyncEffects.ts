import { useEffect } from 'react';
import type { WriterProgressEvent } from '@shared/types';
import type { WriterStudioShared } from './writerStudioTypes';

export function useWriterSyncEffects(ctx: WriterStudioShared): void {
  const {
    api, project, storyLedger, fusionHistory, hasLlmConfigured, resetVersion, preferredTargetWords, onGeneratingStateChange,
    isMountedRef, generatingChapterIdRef, userToggledLlmRef, projectIdRef, latestBpHeadRef, prevSyncedChapterIdRef, setShowAddCharForm, setShowAddFsForm,
    setUseLlm, setDirection, setCustomContinuePrompt, setTargetChapterWords, selectedImportBpId, setSelectedImportBpId, setShowLaunchModal, writerProgress,
    setWriterProgress, activeChapter, setDraftTitle, setDraftStatus, setDraftHook, setDraftConflict, setDraftPayoff, setDraftMeme,
    setDraftSceneBeats, setDraftContent, setPremiseDraft, setReviewReport, setSavingLedger, setLedgerDraft, ledgerSaveTimerRef, setEditingCharId,
    setEditingCharName, setNewCharName, setNewCharArchetype, setNewCharCatchphrase, setNewFsTitle, setNewFsDetail, generatingMode, setGenElapsedSec,
    setGenWarning, baseContinueContentRef, activeChapterIdRef, targetChapterWordsRef, isDirty,
  } = ctx;
  // 本章有未保存修改时拦住关窗/退出，由主进程弹确认框（见 app/window.ts 的 will-prevent-unload）
  useEffect(() => {
    if (!isDirty) return undefined;
    const onBeforeUnload = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
      event.returnValue = false;
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);
  useEffect(() => {
    if (generatingMode === null) {
      setGenElapsedSec(0);
      return;
    }
    setGenElapsedSec(0);
    const timer = window.setInterval(() => {
      setGenElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [generatingMode]);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (ledgerSaveTimerRef.current !== null) {
        window.clearTimeout(ledgerSaveTimerRef.current);
      }
    };
  }, []);

  // 切换项目或用新融书蓝图覆盖立项时，彻底清理所有旧书本地缓存与防抖定时器，杜绝串书/回写旧账本
  useEffect(() => {
    if (ledgerSaveTimerRef.current !== null) {
      window.clearTimeout(ledgerSaveTimerRef.current);
      ledgerSaveTimerRef.current = null;
    }
    setSavingLedger(false);
    setLedgerDraft(storyLedger);
    setCustomContinuePrompt('');
    setDirection('fusion-auto');
    setReviewReport(null);
    setGenWarning(null);
    setShowLaunchModal(false);
    setEditingCharId(null);
    setEditingCharName('');
    setNewCharName('');
    setNewCharArchetype('');
    setNewCharCatchphrase('');
    setNewFsTitle('');
    setNewFsDetail('');
    setShowAddCharForm(false);
    setShowAddFsForm(false);
    baseContinueContentRef.current = '';
    prevSyncedChapterIdRef.current = null;
  }, [project.id, resetVersion]);

  useEffect(() => {
    setPremiseDraft(project.premise);
  }, [project.id, project.premise, resetVersion]);

  useEffect(() => {
    if (ledgerSaveTimerRef.current !== null) {
      window.clearTimeout(ledgerSaveTimerRef.current);
      ledgerSaveTimerRef.current = null;
      setSavingLedger(false);
    }
    setLedgerDraft(storyLedger);
  }, [storyLedger]);

  useEffect(() => {
    if (!userToggledLlmRef.current) {
      setUseLlm(hasLlmConfigured);
    }
  }, [hasLlmConfigured]);

  useEffect(() => {
    if (typeof preferredTargetWords === 'number' && preferredTargetWords >= 1000) {
      setTargetChapterWords(preferredTargetWords);
      targetChapterWordsRef.current = preferredTargetWords;
    }
  }, [project.id, preferredTargetWords]);

  // 只要刚生成了更新的融书蓝图，自动把默认待立项蓝图切到最新一份（不再锁死在旧蓝图）
  useEffect(() => {
    const headId = fusionHistory[0]?.id ?? '';
    if (headId && headId !== latestBpHeadRef.current) {
      latestBpHeadRef.current = headId;
      setSelectedImportBpId(headId);
      return;
    }
    if (headId && !fusionHistory.some((bp) => bp.id === selectedImportBpId)) {
      setSelectedImportBpId(headId);
    }
  }, [fusionHistory, selectedImportBpId]);

  // 订阅四幕接力写作实时进度事件，严格校验项目与章节匹配后逐幕刷新编辑器正文与进度条
  useEffect(() => {
    if (typeof api.onWriterProgress !== 'function') {
      return undefined;
    }
    const unsubscribe = api.onWriterProgress((evt: WriterProgressEvent) => {
      if (!isMountedRef.current) return;
      if (evt.projectId && evt.projectId !== projectIdRef.current) return;
      if (generatingChapterIdRef.current && evt.chapterId !== generatingChapterIdRef.current) return;
      setWriterProgress(evt);
      if (evt.partialText.trim().length > 0 && evt.chapterId === activeChapterIdRef.current) {
        if (evt.mode === 'continue' && baseContinueContentRef.current.trim().length > 0) {
          setDraftContent(`${baseContinueContentRef.current.trimEnd()}\n\n${evt.partialText}`);
        } else {
          setDraftContent(evt.partialText);
        }
      }
    });
    return () => {
      unsubscribe();
    };
  }, [api]);

  // 将写作状态实时同步到全局顶栏，切去「去AI味检测」等页面时可随时看到后台写作进度
  useEffect(() => {
    if (!onGeneratingStateChange) return;
    if (!generatingMode) {
      onGeneratingStateChange(null);
      return;
    }
    const chLabel = activeChapter ? `第${activeChapter.chapterNo}章` : '当前章';
    const stageText = writerProgress
      ? `幕 ${writerProgress.stageIndex}/${writerProgress.totalStages} · ${writerProgress.accumulatedChars.toLocaleString()}字`
      : '生成中…';
    onGeneratingStateChange({ active: true, label: `${chLabel}（${stageText}）` });
  }, [activeChapter, generatingMode, onGeneratingStateChange, writerProgress]);

  useEffect(() => {
    if (!activeChapter) {
      prevSyncedChapterIdRef.current = null;
      setDraftTitle('');
      setDraftStatus('outline');
      setDraftHook('');
      setDraftConflict('');
      setDraftPayoff('');
      setDraftMeme('');
      setDraftSceneBeats([]);
      setDraftContent('');
      setReviewReport(null);
      setGenWarning(null);
      return;
    }
    if (generatingChapterIdRef.current === activeChapter.id) {
      return;
    }
    const chapterChanged = prevSyncedChapterIdRef.current !== activeChapter.id;
    prevSyncedChapterIdRef.current = activeChapter.id;
    setDraftTitle(activeChapter.title);
    setDraftStatus(activeChapter.status);
    setDraftHook(activeChapter.outlineHook);
    setDraftConflict(activeChapter.outlineConflict);
    setDraftPayoff(activeChapter.outlinePayoff);
    setDraftMeme(activeChapter.memeLine);
    setDraftSceneBeats(activeChapter.sceneBeats ?? []);
    setDraftContent(activeChapter.content);
    // 仅在真正切换到其他章节时清除上一章的审稿与回退警告，绝不在同章保存后瞬间抹掉警告提示
    if (chapterChanged) {
      setGenWarning(null);
      setReviewReport(null);
    }
  }, [activeChapter]);

}
