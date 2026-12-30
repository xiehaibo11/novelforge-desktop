import type { ChapterItem } from '@shared/types';
import { buildNextOutlineRequest, mergePlannedOutline, replaceWith } from './writerStudioHelpers';
import type { ChapterListActions, WriterStudioShared } from './writerStudioTypes';

/** 还没定标题的章：开写前自动规划标题与细纲并落盘。没规划成时返回 null，调用方不要开写 */
export async function planBlankChapter(
  ctx: WriterStudioShared & ChapterListActions,
  chapter: ChapterItem,
  targetWords: number,
  /** 套路细纲不当成作者定好的内容，全部重新规划 */
  keepDraftOutline = true,
): Promise<ChapterItem | null> {
  const {
    api, project, characters, foreshadows, premiseDraft, ledgerDraft, useLlm, hasLlmConfigured, onNotify, isMountedRef, projectIdRef,
    stopRequestedRef, chaptersRef, activeChapterIdRef, persistChapterList, setGeneratingMode, setGenWarning, setWriterProgress,
    setDraftTitle, setDraftHook, setDraftConflict, setDraftPayoff, setDraftMeme,
  } = ctx;
  const originProjectId = projectIdRef.current;
  let planned: ChapterItem | null = null;
  // 规划期间就锁住编辑器和写作按钮；规划成功后由 handleGenerate 接着用同一个状态写正文
  setGeneratingMode('expand');
  setGenWarning(null);
  setWriterProgress({
    projectId: originProjectId,
    chapterId: chapter.id,
    mode: 'expand',
    stageIndex: 1,
    totalStages: targetWords >= 3000 ? 4 : 1,
    stageTitle: `正在根据前文规划第 ${chapter.chapterNo} 章标题与细纲，随后自动开写…`,
    accumulatedChars: 0,
    targetWords,
    partialText: '',
  });
  try {
    const res = await api.generateNextChapterOutline(
      buildNextOutlineRequest({
        chapterNo: chapter.chapterNo,
        // 按章节号取前文，不依赖目标章是否已出现在列表里
        priorChapters: chaptersRef.current.filter((c) => c.chapterNo < chapter.chapterNo),
        project,
        premise: premiseDraft,
        characters,
        foreshadows,
        storyLedger: ledgerDraft,
        ...(keepDraftOutline ? { draftOutline: chapter } : {}),
        useLlm,
      }),
    );
    // 规划期间换了书：章节列表已经是另一本的，不能再落盘
    if (!isMountedRef.current || projectIdRef.current !== originProjectId) return null;
    if (stopRequestedRef.current) {
      onNotify(`已停止，第 ${chapter.chapterNo} 章还没开写；点「四幕写满」可以接着写`, 'info');
      return null;
    }
    if (!res.ok) {
      onNotify(`规划第 ${chapter.chapterNo} 章细纲失败：${res.error.message}。还没开写，再点一次写作按钮可重试`, 'error');
      return null;
    }
    // 配置了大模型却只拿到本地模板：没有作者把关，不拿套路细纲去写整章
    if (useLlm && hasLlmConfigured && res.data.modeUsed === 'local') {
      onNotify(`${res.data.warning ?? ''}本地细纲比较套路，这次没有采用，也还没开写；再点一次写作按钮可重试`, 'error');
      return null;
    }
    // 套路细纲和金句先清空，否则会被当成作者写好的留下来，AI 规划的反而丢掉
    const base = keepDraftOutline ? chapter : { ...chapter, outlineHook: '', outlineConflict: '', outlinePayoff: '', memeLine: '' };
    const saved = mergePlannedOutline(base, res.data.chapter);
    if (!(await persistChapterList(replaceWith(saved), `已规划「${saved.title}」，开始写正文`, originProjectId))) return null;
    if (projectIdRef.current !== originProjectId) return null;
    if (activeChapterIdRef.current === saved.id) {
      setDraftTitle(saved.title);
      setDraftHook(saved.outlineHook);
      setDraftConflict(saved.outlineConflict);
      setDraftPayoff(saved.outlinePayoff);
      setDraftMeme(saved.memeLine);
    }
    planned = saved;
    return saved;
  } catch (err: unknown) {
    if (isMountedRef.current) onNotify(err instanceof Error ? err.message : '规划本章细纲异常', 'error');
    return null;
  } finally {
    if (!planned && isMountedRef.current) {
      setGeneratingMode(null);
      setWriterProgress(null);
    }
  }
}
