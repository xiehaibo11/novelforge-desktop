import type { ChapterItem, ChapterStatus } from '@shared/types';
import { CONTINUE_DIRECTIONS } from './constants';
import { isDuplicateChapterTitle, isPlaceholderChapterTitle } from '@shared/chapterTitle';
import { planBlankChapter } from './planBlankChapter';
import { buildAvoidRepeatNote } from '@shared/bookRepetition';
import { afterGeneration, chapterHold, priorHold } from '@shared/chapterIntegrity';
import { factDoubtsAfterWriting } from '@shared/factDoubts';
import { buildNeighborContext, countWords, replaceWith } from './writerStudioHelpers';
import type { WriterStudioShared, ChapterListActions, LedgerActions, ChapterGenerateAction, GenerateArgs } from './writerStudioTypes';

export function useChapterGenerateActions(ctx: WriterStudioShared & ChapterListActions & LedgerActions): ChapterGenerateAction {
  const {
    api, project, characters, foreshadows, setWritingChapterId,
    onNotify, isMountedRef, stopRequestedRef, generatingChapterIdRef, projectIdRef, direction, customContinuePrompt, injectFusionDna,
    setWriterProgress, setDraftStatus, setDraftSceneBeats, setDraftContent, premiseDraft, autoPlanBeats,
    ledgerDraft, setGeneratingMode, setGenWarning, baseContinueContentRef, chaptersRef, charactersRef, foreshadowsRef, storyLedgerRef, activeChapterIdRef, targetChapterWordsRef,
    activeFusionDna, buildUpdatedActiveChapter, persistChapterList, handleExtractLedger,
  } = ctx;
  async function generateChapter(...[action, chapterOverride, targetWordsOverride, ledgerOverride]: GenerateArgs): Promise<string | null> {
    const source = chapterOverride ?? buildUpdatedActiveChapter();
    if (!source) return null;
    const blocked = priorHold(chaptersRef.current, source.chapterNo);
    if (blocked) {
      onNotify(blocked, 'error');
      return null;
    }
    // 平台规范：第 1 章开篇必须先写，第 1 章还空着时不生成后面章节的正文
    const chapterOne = chaptersRef.current.find((c) => c.chapterNo === 1);
    if (source.chapterNo > 1 && chapterOne && chapterOne.content.trim().length === 0) {
      onNotify('请先写第 1 章开篇：平台规范要求开篇先行，第 1 章写好后才能生成后面章节', 'info');
      void ctx.handleSwitchChapter(chapterOne.id);
      return null;
    }

    stopRequestedRef.current = false;
    setWritingChapterId(source.id);
    const originProjectId = projectIdRef.current;
    // 手动逐章开写前，上一章写过正文却还没摘要的，先让 AI 记账；没记成就停下，免得带着旧账往后写
    const sourceIdx = chaptersRef.current.findIndex((c) => c.id === source.id);
    const prevChapter =
      sourceIdx > 0
        ? chaptersRef.current[sourceIdx - 1]
        : chaptersRef.current.find((c) => c.chapterNo === source.chapterNo - 1);
    if (prevChapter && prevChapter.content.trim().length > 0 && !prevChapter.chapterSummary) {
      const synced = await handleExtractLedger(prevChapter);
      if (!synced || !isMountedRef.current || projectIdRef.current !== originProjectId || stopRequestedRef.current) {
        if (isMountedRef.current) setWritingChapterId(null);
        return null;
      }
    }
    const liveCharacters = charactersRef?.current ?? characters;
    const liveForeshadows = foreshadowsRef?.current ?? foreshadows;
    const effectiveLedger = ledgerOverride ?? storyLedgerRef?.current ?? ledgerDraft;
    const effectiveTarget = targetWordsOverride ?? targetChapterWordsRef.current;
    // 还没定标题，或标题和别的章重复的空白章：先自动规划标题与细纲，再接着写正文
    const isTemplate = source.content.trim().length === 0 && isDuplicateChapterTitle(source, chaptersRef.current);
    const needsPlan = action === 'expand' && (isTemplate || isPlaceholderChapterTitle(source.title));
    const current = needsPlan
      ? await planBlankChapter({ ...ctx, characters: liveCharacters, foreshadows: liveForeshadows, ledgerDraft: effectiveLedger }, source, effectiveTarget, !isTemplate)
      : source;
    if (!current) {
      if (isMountedRef.current) setWritingChapterId(null);
      return null;
    }
    const apiMode: 'expand' | 'continue' = action === 'expand' ? 'expand' : 'continue';
    const existingLen = countWords(current.content);
    const requestedWords =
      action === 'expand'
        ? effectiveTarget
        : action === 'fill'
          ? Math.min(5000, Math.max(300, effectiveTarget - existingLen)) // 300 与「一键补满」按钮显示阈值一致，不再强制 800 字下限
          : 1200;

    let finishedId: string | null = null;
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
          writingWeights: project.writingWeights,
        },
        characters: liveCharacters,
        openForeshadows: liveForeshadows.filter((f) => f.status === 'open'),
        storyLedger: effectiveLedger,
        ...(current.sceneBeats && current.sceneBeats.length > 0
          ? { sceneBeats: current.sceneBeats }
          : {}),
        ...(effectiveLedger.styleSample.trim().length > 0
          ? { styleSample: effectiveLedger.styleSample.trim() }
          : {}),
        autoPlanBeats: apiMode === 'expand' ? autoPlanBeats : false,
        ...buildNeighborContext(chaptersRef.current, current.id),
        avoidRepeatNote: buildAvoidRepeatNote(
          chaptersRef.current.filter((c) => c.chapterNo < current.chapterNo),
          { project, characters: liveCharacters, storyLedger: effectiveLedger },
        ),
        targetWords: requestedWords,
      });
      // 结果已到手，不再算「写到一半」：这时切回这一章，编辑器要跟着存档走
      generatingChapterIdRef.current = null;
      if (!isMountedRef.current) return null;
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
        }
        const totalNow = countWords(nextContent);
        const segNote =
          typeof res.data.segmentsGenerated === 'number' && res.data.segmentsGenerated > 1
            ? ` · ${res.data.segmentsGenerated}幕接力`
            : '';
        if (stillSameProject) {
          const savedChapter: ChapterItem = {
            ...current,
            ...(nextBeats && nextBeats.length > 0 ? { sceneBeats: nextBeats } : {}),
            ...(res.data.skillIds ? { skillIds: res.data.skillIds } : {}),
            content: nextContent,
            status: nextStatus,
            factDoubts: factDoubtsAfterWriting(apiMode, current, res.data.factDoubts),
            ...afterGeneration(current, apiMode, res.data, nextContent),
            chapterSummary: undefined, // 正文变了，旧摘要作废，写下一章前会重新记账
            updatedAt: new Date().toISOString(),
          };
          const hold = chapterHold(savedChapter);
          const saved = await persistChapterList(
            replaceWith(savedChapter),
            hold ? undefined : action === 'expand'
              ? `第 ${current.chapterNo} 章已扩写至 ${totalNow.toLocaleString()} 字${segNote}`
              : action === 'fill'
                ? `第 ${current.chapterNo} 章已补写 +${res.data.addedChars.toLocaleString()} 字（当前 ${totalNow.toLocaleString()} 字）`
                : `第 ${current.chapterNo} 章续写完成（+${res.data.addedChars.toLocaleString()} 字 · 当前 ${totalNow.toLocaleString()} 字）`,
            originProjectId,
          );
          // 整章完整写完才接着写下一章；中途断掉就停在这里，等作者看过
          if (saved && hold) onNotify(`第 ${current.chapterNo} 章已留作草稿，暂停连写。${hold}`, 'info');
          if (saved && action !== 'continue' && !hold && !stopRequestedRef.current) {
            finishedId = current.id;
          }
        } else {
          onNotify(
            `后台章节「${current.title}」已生成并自动落盘至原作品（${totalNow.toLocaleString()} 字）`,
            'success',
          );
        }
        if (res.data.warning) {
          onNotify(res.data.warning, 'info');
        }
        if (res.data.factFixes) {
          onNotify(`第 ${current.chapterNo} 章和前文核对过，改正 ${res.data.factFixes.length} 处：${res.data.factFixes.join('；')}`, 'info');
        }
        if (res.data.factDoubts) {
          onNotify(`第 ${current.chapterNo} 章有 ${res.data.factDoubts.length} 处前后可能对不上，AI 没敢改，已列在正文上方`, 'info');
        }
        if (res.data.factCheckFailed) {
          onNotify(`第 ${current.chapterNo} 章写好了，但没和前文核对成，发布前自己看一眼人名、地点和数目`, 'info');
        }
      } else {
        // 没写成：编辑器里可能已显示新写的半章，换回原来的正文
        if (activeChapterIdRef.current === current.id) setDraftContent(current.content);
        if (stopRequestedRef.current) {
          onNotify(current.content.trim() ? `已停止，第 ${current.chapterNo} 章正文没有改动` : `已停止，第 ${current.chapterNo} 章还空着；点「四幕写满」可以接着写`, 'info');
        } else {
          setGenWarning(`没写成：${res.error.message}`);
          onNotify(`写作生成失败：${res.error.message}`, 'error');
        }
      }
    } catch (err: unknown) {
      if (isMountedRef.current) {
        if (projectIdRef.current === originProjectId && activeChapterIdRef.current === current.id) {
          setDraftContent(current.content);
        }
        const reason = err instanceof Error ? err.message : '写作生成异常';
        setGenWarning(`没写成：${reason}`);
        onNotify(reason, 'error');
      }
    } finally {
      generatingChapterIdRef.current = null;
      if (isMountedRef.current) {
        setGeneratingMode(null);
        setWriterProgress(null);
        setWritingChapterId(null);
      }
    }
    return finishedId;
  }

  return { generateChapter };
}
