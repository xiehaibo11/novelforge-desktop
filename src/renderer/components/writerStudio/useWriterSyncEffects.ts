import { useEffect } from 'react';
import type { ChapterItem, WriterProgressEvent } from '@shared/types';
import { polishedUnderDraft } from '@shared/chapterPolish';
import { liveChapterText } from './writerStudioHelpers';
import type { WriterStudioShared } from './writerStudioTypes';

export function useWriterSyncEffects(ctx: WriterStudioShared): void {
  const {
    api, project, storyLedger, fusionHistory, resetVersion, preferredTargetWords, onGeneratingStateChange,
    isMountedRef, generatingChapterIdRef, projectIdRef, latestBpHeadRef, prevSyncedChapterRef, lastSentDraftRef, setShowAddCharForm, setShowAddFsForm,
    setDirection, setCustomContinuePrompt, setTargetChapterWords, selectedImportBpId, setSelectedImportBpId, setShowLaunchModal, writerProgress,
    setWriterProgress, chapters, activeChapter, setDraftChapterId, setDraftTitle, setDraftStatus, setDraftHook, setDraftConflict, setDraftPayoff, setDraftMeme,
    setDraftSceneBeats, setDraftContent, setPremiseDraft, setReviewReport, setSavingLedger, setLedgerDraft, ledgerSaveTimerRef, setEditingCharId,
    setEditingCharName, setNewCharName, setNewCharArchetype, setNewCharCatchphrase, setNewFsTitle, setNewFsDetail, generatingMode, setGenElapsedSec,
    setGenWarning, baseContinueContentRef, activeChapterIdRef, targetChapterWordsRef, isDirty, writingChapterId,
    draftContent, onNotify,
  } = ctx;
  // 有未保存修改或 AI 正在写时拦住关窗/退出，由主进程弹确认框（见 app/window.ts 的 will-prevent-unload）
  useEffect(() => {
    if (!isDirty && writingChapterId === null) return undefined;
    const onBeforeUnload = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
      event.returnValue = false;
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty, writingChapterId]);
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
    ctx.storyLedgerRef.current = storyLedger;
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
    prevSyncedChapterRef.current = null;
  }, [project.id, resetVersion]);

  useEffect(() => {
    setPremiseDraft(project.premise);
  }, [project.id, project.premise, resetVersion]);

  useEffect(() => {
    if (ledgerSaveTimerRef.current !== null) {
      // 其它章节保存会清掉对应的旧事件。保留仍在防抖等待中的手改字段。
      const pending = { ...ctx.storyLedgerRef.current, chapterEvents: storyLedger.chapterEvents };
      ctx.storyLedgerRef.current = pending;
      setLedgerDraft(pending);
      return;
    }
    setLedgerDraft(storyLedger);
  }, [storyLedger]);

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
        setDraftContent(liveChapterText(evt, baseContinueContentRef.current));
      }
    });
    return () => {
      unsubscribe();
    };
  }, [api]);

  // 开始记账就阻止切书，进度文本由标题栏和侧栏独立订阅。卸载时不得留下忙碌标记。
  useEffect(() => () => onGeneratingStateChange?.(null), [onGeneratingStateChange]);
  useEffect(() => {
    if (!onGeneratingStateChange) return;
    if (!generatingMode && !writingChapterId) {
      onGeneratingStateChange(null);
      return;
    }
    const writing = chapters.find((ch) => ch.id === (writingChapterId ?? writerProgress?.chapterId)) ?? activeChapter;
    const chLabel = writing ? `第${writing.chapterNo}章` : '当前章';
    const stageText = writerProgress
      ? `幕 ${writerProgress.stageIndex}/${writerProgress.totalStages} · ${writerProgress.accumulatedChars.toLocaleString()}字`
      : '生成中…';
    onGeneratingStateChange({ active: true, label: `${chLabel}（${stageText}）` });
  }, [activeChapter, chapters, generatingMode, writingChapterId, onGeneratingStateChange, writerProgress]);

  useEffect(() => {
    if (!activeChapter) {
      prevSyncedChapterRef.current = null;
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
    const prev = prevSyncedChapterRef.current;
    prevSyncedChapterRef.current = activeChapter;
    const chapterChanged = prev?.id !== activeChapter.id;
    const writingHere = generatingChapterIdRef.current === activeChapter.id;
    if (writingHere && !chapterChanged) return;
    // 同一章只更新存档里真正变了的字段：AI 在后台存别的章时，这一章还没保存的改动要留着
    const sent = lastSentDraftRef.current?.id === activeChapter.id ? lastSentDraftRef.current : prev;
    const fresh = (key: keyof ChapterItem): boolean =>
      chapterChanged || [prev, sent].every((known) => JSON.stringify(known?.[key]) !== JSON.stringify(activeChapter[key]));
    setDraftChapterId(activeChapter.id);
    if (fresh('title')) setDraftTitle(activeChapter.title);
    if (fresh('status')) setDraftStatus(activeChapter.status);
    if (fresh('outlineHook')) setDraftHook(activeChapter.outlineHook);
    if (fresh('outlineConflict')) setDraftConflict(activeChapter.outlineConflict);
    if (fresh('outlinePayoff')) setDraftPayoff(activeChapter.outlinePayoff);
    if (fresh('memeLine')) setDraftMeme(activeChapter.memeLine);
    if (fresh('sceneBeats')) setDraftSceneBeats(activeChapter.sceneBeats ?? []);
    if (writingHere && writerProgress?.partialText.trim()) setDraftContent(liveChapterText(writerProgress, baseContinueContentRef.current));
    else if (polishedUnderDraft(prev, activeChapter, draftContent)) {
      onNotify('这一章刚在后台精修过，你没保存的改动还在；保存就用你的版本', 'info');
    } else if (fresh('content')) setDraftContent(activeChapter.content);
    // 仅在真正切换到其他章节时清除上一章的审稿与回退警告，绝不在同章保存后瞬间抹掉警告提示
    if (chapterChanged) {
      setGenWarning(null);
      setReviewReport(null);
    }
  }, [activeChapter]);

}
