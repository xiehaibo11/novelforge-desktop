import { useEffect, useState } from 'react';
import type { ChapterItem, ChapterStatus, StoryLedger } from '@shared/types';
import { CONTINUE_DIRECTIONS } from './constants';
import { isPlaceholderChapterTitle } from '@shared/chapterTitle';
import { planBlankChapter } from './planBlankChapter';
import { buildNeighborContext, countWords, createPlaceholderChapter } from './writerStudioHelpers';
import type { WriterStudioShared, ChapterListActions, LedgerActions, GenerateActions } from './writerStudioTypes';

export function useChapterGenerateActions(ctx: WriterStudioShared & ChapterListActions & LedgerActions): GenerateActions {
  const {
    api, project, characters, foreshadows, storyLedger, preferredTargetWords, autoWriteChapterId, onAutoWriteConsumed,
    onNotify, isMountedRef, generatingChapterIdRef, projectIdRef, useLlm, direction, customContinuePrompt, injectFusionDna,
    setWriterProgress, activeChapter, setDraftStatus, setDraftSceneBeats, setDraftContent, premiseDraft, autoDiscoverCast, autoPlanBeats,
    ledgerDraft, generatingMode, setGeneratingMode, setGenWarning, baseContinueContentRef, chaptersRef, activeChapterIdRef, targetChapterWordsRef,
    activeFusionDna, buildUpdatedActiveChapter, persistChapterList, autoSyncCastAndLedger,
    nextChapter, isDirty, onSelectChapterId, handleExtractLedger, hasLlmConfigured,
  } = ctx;
  const [queuedWriteId, setQueuedWriteId] = useState<string | null>(null);
  async function handleGenerate(
    action: 'expand' | 'fill' | 'continue',
    chapterOverride?: ChapterItem,
    targetWordsOverride?: number,
    ledgerOverride?: StoryLedger,
    requireLlm = false,
  ): Promise<void> {
    const source = chapterOverride ?? buildUpdatedActiveChapter();
    if (!source) return;
    // 平台规范：第 1 章开篇必须先写，第 1 章还空着时不生成后面章节的正文
    const chapterOne = chaptersRef.current.find((c) => c.chapterNo === 1);
    if (source.chapterNo > 1 && chapterOne && chapterOne.content.trim().length === 0) {
      onNotify('请先写第 1 章开篇：平台规范要求开篇先行，第 1 章写好后才能生成后面章节', 'info');
      void ctx.handleSwitchChapter(chapterOne.id);
      return;
    }

    const originProjectId = projectIdRef.current;
    const effectiveTarget = targetWordsOverride ?? targetChapterWordsRef.current;
    // 还没定标题的空白章：先自动规划标题与细纲，再接着写正文
    const needsPlan = action === 'expand' && isPlaceholderChapterTitle(source.title);
    const current = needsPlan ? await planBlankChapter(ctx, source, effectiveTarget) : source;
    if (!current) return;
    const effectiveLedger = ledgerOverride ?? ledgerDraft;
    const apiMode: 'expand' | 'continue' = action === 'expand' ? 'expand' : 'continue';
    const existingLen = countWords(current.content);
    const requestedWords =
      action === 'expand'
        ? effectiveTarget
        : action === 'fill'
          ? Math.min(5000, Math.max(300, effectiveTarget - existingLen)) // 300 与「一键补满」按钮显示阈值一致，不再强制 800 字下限
          : 1200;

    baseContinueContentRef.current = apiMode === 'continue' ? current.content : '';
    generatingChapterIdRef.current = current.id;
    setGeneratingMode(action);
    setGenWarning(null);
    setWriterProgress({
      projectId: originProjectId,
      chapterId: current.id,
      mode: apiMode,
      stageIndex: 1,
      totalStages:
        apiMode === 'expand' && requestedWords >= 3000
          ? 4
          : apiMode === 'continue' && requestedWords > 1800
            ? Math.min(4, Math.ceil(requestedWords / 1150))
            : 1,
      stageTitle:
        action === 'expand'
          ? `正在启动四幕接力引擎（目标 ${requestedWords} 字${injectFusionDna && activeFusionDna ? ' · 已融合本书专属融书基因' : ''}）…`
          : action === 'fill'
            ? `正在衔接前文补满至 ${effectiveTarget} 字（需补约 ${requestedWords} 字）…`
            : customContinuePrompt.trim()
              ? `正在按自定义指令续写：${customContinuePrompt.trim().slice(0, 24)}…`
              : `正在按「${CONTINUE_DIRECTIONS.find((d) => d.value === direction)?.label ?? 'AI 融书自动推进'}」智能续写…`,
      accumulatedChars: 0,
      targetWords: requestedWords,
      partialText: '',
    });

    try {
      const res = await api.generateChapterText({
        projectId: originProjectId,
        mode: apiMode,
        direction: apiMode === 'continue' ? direction : undefined,
        ...(apiMode === 'continue' && customContinuePrompt.trim().length > 0
          ? { customInstruction: customContinuePrompt.trim() }
          : {}),
        ...(injectFusionDna && activeFusionDna ? { fusionDna: activeFusionDna } : {}),
        chapter: current,
        project: {
          title: project.title,
          premise: premiseDraft.trim() || project.premise,
          goldenFinger: project.goldenFinger,
          styles: project.styles,
          writerSkillIds: project.writerSkillIds,
        },
        characters,
        openForeshadows: foreshadows.filter((f) => f.status === 'open'),
        storyLedger: effectiveLedger,
        ...(current.sceneBeats && current.sceneBeats.length > 0
          ? { sceneBeats: current.sceneBeats }
          : {}),
        ...(effectiveLedger.styleSample.trim().length > 0
          ? { styleSample: effectiveLedger.styleSample.trim() }
          : {}),
        autoPlanBeats: apiMode === 'expand' ? autoPlanBeats : false,
        ...buildNeighborContext(chaptersRef.current, current.id),
        targetWords: requestedWords,
        useLlm,
        ...(requireLlm && useLlm && hasLlmConfigured ? { requireLlm: true } : {}),
      });
      if (!isMountedRef.current) return;
      if (res.ok) {
        const stillSameProject = projectIdRef.current === originProjectId;
        const nextContent =
          apiMode === 'continue' && current.content.trim().length > 0
            ? `${current.content.trimEnd()}\n\n${res.data.text}`
            : res.data.text;
        const nextStatus: ChapterStatus = current.status === 'outline' ? 'draft' : current.status;
        const nextBeats = res.data.generatedSceneBeats ?? current.sceneBeats;
        if (stillSameProject && activeChapterIdRef.current === current.id) {
          setDraftContent(nextContent);
          setDraftStatus(nextStatus);
          if (res.data.generatedSceneBeats && res.data.generatedSceneBeats.length > 0) {
            setDraftSceneBeats(res.data.generatedSceneBeats);
          }
          if (res.data.warning) {
            setGenWarning(res.data.warning);
          }
        }
        const totalNow = countWords(nextContent);
        const engineLabel = res.data.modeUsed === 'llm' ? 'LLM' : '本地引擎';
        const segNote =
          typeof res.data.segmentsGenerated === 'number' && res.data.segmentsGenerated > 1
            ? ` · ${res.data.segmentsGenerated}幕接力`
            : '';
        if (stillSameProject) {
          const savedChapter: ChapterItem = {
            ...current,
            ...(nextBeats && nextBeats.length > 0 ? { sceneBeats: nextBeats } : {}),
            content: nextContent,
            status: nextStatus,
            updatedAt: new Date().toISOString(),
          };
          const nextList = chaptersRef.current.map((ch) =>
            ch.id === savedChapter.id ? savedChapter : ch,
          );
          await persistChapterList(
            nextList,
            action === 'expand'
              ? `本章已扩写至 ${totalNow.toLocaleString()} 字（${engineLabel}${segNote}）`
              : action === 'fill'
                ? `已补写 +${res.data.addedChars.toLocaleString()} 字（${engineLabel} · 当前 ${totalNow.toLocaleString()} 字）`
                : `智能续写完成（+${res.data.addedChars.toLocaleString()} 字 · ${engineLabel} · 当前 ${totalNow.toLocaleString()} 字）`,
            originProjectId,
          );
          if (autoDiscoverCast && totalNow >= 120) {
            void autoSyncCastAndLedger(savedChapter, originProjectId);
          }
        } else {
          onNotify(
            `后台章节「${current.title}」已生成并自动落盘至原作品（${totalNow.toLocaleString()} 字 · ${engineLabel}）`,
            'success',
          );
        }
        if (res.data.warning) {
          onNotify(res.data.warning, 'info');
        }
      } else {
        onNotify(`写作生成失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (isMountedRef.current) {
        onNotify(err instanceof Error ? err.message : '写作生成异常', 'error');
      }
    } finally {
      generatingChapterIdRef.current = null;
      if (isMountedRef.current) {
        setGeneratingMode(null);
        setWriterProgress(null);
      }
    }
  }

  /**
   * 「写下一章」：本章写过但还没做过账本同步时先同步（记下本章真实发生的事、新角色和伏笔），
   * 再切到下一章（没有就新建）；本章有正文且下一章还空着就直接开写（本章空着不跳写，防止断档）。
   */
  async function handleWriteNextChapter(): Promise<void> {
    const current = buildUpdatedActiveChapter();
    if (!current || generatingMode !== null) return;
    const hasContent = current.content.trim().length > 0;
    if (!nextChapter && !hasContent) return;
    // 后续都基于这份已落盘的列表，不再走 handleSwitchChapter，避免旧闭包里的章节把刚写入的摘要覆盖掉
    let list = chaptersRef.current.map((ch) => (ch.id === current.id ? current : ch));
    const synced = hasContent && !current.chapterSummary ? await handleExtractLedger() : null;
    if (!isMountedRef.current) return;
    // 账本同步期间作者已切到别的章：不再强行跳章，否则那一章刚打的字会被冲掉
    if (activeChapterIdRef.current !== current.id) return;
    if (synced) list = synced;
    else if (isDirty && !(await persistChapterList(list))) return;
    // 已是最后一章：先建一个待规划的空白章，开写前会按前文自动规划标题与细纲
    let target = nextChapter;
    if (!target) {
      target = createPlaceholderChapter(list.length + 1);
      if (!(await persistChapterList([...list, target]))) return;
    }
    onSelectChapterId(target.id);
    if (hasContent && target.content.trim().length === 0) setQueuedWriteId(target.id);
  }

  // 切章后的这一轮渲染里再开写，用的才是刚同步的账本与角色；没切过去就作废，免得以后点开那一章时突然自己写起来
  useEffect(() => {
    if (!queuedWriteId) return;
    setQueuedWriteId(null);
    if (activeChapter?.id === queuedWriteId && generatingMode === null) {
      void handleGenerate('expand', activeChapter, undefined, undefined, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedWriteId]);

  // 支持从融书蓝图弹窗勾选「进入后自动写满第 X 章」：强制走四幕重写并读取最新 prop 账本与目标字数，绝不沿用上一本书旧状态
  useEffect(() => {
    if (!autoWriteChapterId || !activeChapter || generatingMode !== null) {
      return;
    }
    if (activeChapter.id !== autoWriteChapterId) {
      return;
    }
    onAutoWriteConsumed?.();
    const targetWordsNow = preferredTargetWords ?? targetChapterWordsRef.current;
    void handleGenerate('expand', activeChapter, targetWordsNow, storyLedger);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoWriteChapterId, activeChapter?.id, generatingMode]);

  return {
    handleGenerate,
    handleWriteNextChapter,
  };
}
