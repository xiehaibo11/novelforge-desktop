import type {
  ChapterGenerateRequest,
  ChapterGenerateResponse,
  ChapterSceneBeat,
  ContinuationDirection,
  PlanSceneBeatsRequest,
  PlanSceneBeatsResponse,
  WriterProgressEvent,
} from '../../../shared/types';
import { requireLlm } from '../llmClient';
import { buildActPlan } from './actPlan';
import { runActRelay } from './actRelay';
import { CHAPTER_SYSTEM_PROMPT, buildChapterSharedContextLines } from './chapterPrompt';
import { DEFAULT_CHAPTER_TARGET_WORDS, DEFAULT_CONTINUE_TARGET_WORDS } from './constants';
import { buildContinueSegmentPlans } from './continuePlan';
import type { WriterDeps } from './deps';
import { describeFix, fixConflicts } from './factCheck';
import { isTemplateSceneBeats } from './sceneBeats';
import { clamp, countChars } from './textUtils';
import { extractTitleLocationAndKeywords } from './titleAnchors';

/** generateChapterText 的依赖：在 WriterDeps 之上还需分场规划能力 */
export interface ChapterGenerateDeps extends WriterDeps {
  readonly planSceneBeats: (req: PlanSceneBeatsRequest) => Promise<PlanSceneBeatsResponse>;
}

/** 章节正文生成流程：分场锁定、四幕接力与字数补足；全程由 AI 写，没接上或一个字没写出来就报错 */
export async function generateChapterText(
  deps: ChapterGenerateDeps,
  req: ChapterGenerateRequest,
  onProgress?: (event: WriterProgressEvent) => void,
): Promise<ChapterGenerateResponse> {
  const targetWords = clamp(
    req.targetWords ??
      (req.mode === 'continue' ? DEFAULT_CONTINUE_TARGET_WORDS : DEFAULT_CHAPTER_TARGET_WORDS),
    400,
    6000,
  );

  const llmConfig = await deps.getLlmConfig();
  requireLlm(llmConfig);

  // 确定本章锁定分场剧本（若已有分场与当前标题场景冲突，则自动作废旧分场重新拆场，防跑偏）
  let activeSceneBeats: ChapterSceneBeat[] | undefined =
    req.sceneBeats && req.sceneBeats.length > 0
      ? req.sceneBeats
      : req.chapter.sceneBeats && req.chapter.sceneBeats.length > 0
        ? req.chapter.sceneBeats
        : undefined;
  if (activeSceneBeats && activeSceneBeats.length > 0 && req.mode === 'expand') {
    const titleAnchors = extractTitleLocationAndKeywords(
      req.chapter.title,
      req.chapter.outlineHook,
    );
    const firstLoc = activeSceneBeats[0]?.location ?? '';
    if (
      titleAnchors.primaryLocation &&
      firstLoc &&
      !firstLoc.includes(titleAnchors.primaryLocation) &&
      !titleAnchors.primaryLocation.includes(firstLoc)
    ) {
      activeSceneBeats = undefined;
    }
  }
  if (activeSceneBeats && req.autoPlanBeats && isTemplateSceneBeats(activeSceneBeats)) {
    activeSceneBeats = undefined;
  }
  let newlyGeneratedBeats: ChapterSceneBeat[] | undefined;
  let skillIds: string[] | undefined;
  let report = onProgress;

  if (req.mode === 'expand' && targetWords >= 2200) {
    if (!activeSceneBeats && req.autoPlanBeats) {
      onProgress?.({
        chapterId: req.chapter.id,
        mode: req.mode,
        stageIndex: 1,
        totalStages: 5,
        stageTitle: '第 0 步 · 拆解 4 幕分场剧本，并挑选本章用得上的写作技能',
        accumulatedChars: 0,
        targetWords,
        partialText: '',
      });
      try {
        const planned = await deps.planSceneBeats({
          chapter: req.chapter,
          project: req.project,
          characters: req.characters,
          openForeshadows: req.openForeshadows,
          storyLedger: req.storyLedger,
          previousChapterSummary: req.previousChapterSummary,
          nextChapterOutline: req.nextChapterOutline,
          avoidRepeatNote: req.avoidRepeatNote,
        });
        activeSceneBeats = planned.sceneBeats;
        newlyGeneratedBeats = planned.sceneBeats;
        skillIds = planned.skillIds;
      } catch (err: unknown) {
        if (deps.signal?.aborted) throw err;
        // 没拆成就直接按细纲写，不拿固定模板顶替；写作进度里一直标明，别让作者蒙在鼓里
        report = (event) => onProgress?.({ ...event, stageTitle: `${event.stageTitle}（分场没拆成，直接按细纲写）` });
      }
    }
  }

  /** 核对失败或被停止时保留待核标记。旧章重写被停止时，由下方拦截覆盖。 */
  const checkFacts = async (draft: ChapterGenerateResponse): Promise<ChapterGenerateResponse> => {
    if (!deps.bookChapters) return draft;
    report?.({
      chapterId: req.chapter.id,
      mode: req.mode,
      stageIndex: plans.length,
      totalStages: plans.length,
      stageTitle: '写完了，另一个 AI 正在和前面所有章节核对人名、地点、数目…',
      accumulatedChars: draft.addedChars,
      targetWords,
      partialText: draft.text,
    });
    try {
      const checked = await fixConflicts(
        llmConfig,
        draft.text,
        {
          chapterNo: req.chapter.chapterNo,
          priorChapters: deps.bookChapters,
          existingText: req.mode === 'continue' ? req.chapter.content : undefined,
          characters: req.characters,
          storyLedger: req.storyLedger,
        },
        deps.signal,
      );
      return {
        ...draft,
        text: checked.text,
        addedChars: countChars(checked.text),
        ...(checked.fixes.length > 0 ? { factFixes: checked.fixes.map(describeFix) } : {}),
        ...(checked.doubts.length > 0 ? { factDoubts: [...checked.doubts] } : {}),
      };
    } catch {
      return { ...draft, factCheckFailed: true };
    }
  };

  const direction: ContinuationDirection = req.direction ?? 'fusion-auto';
  const sharedContextLines = buildChapterSharedContextLines(
    { ...req, sceneBeats: activeSceneBeats, chapter: skillIds ? { ...req.chapter, skillIds } : req.chapter },
    deps.bookChapters,
  );
  const plans =
    req.mode === 'expand'
      ? buildActPlan(req, targetWords, activeSceneBeats)
      : buildContinueSegmentPlans(direction, targetWords, req.customInstruction, req.fusionDna);
  const written = await runActRelay({
    req,
    llmConfig,
    targetWords,
    plans,
    activeSceneBeats,
    newlyGeneratedBeats,
    sharedContextLines,
    systemPrompt: CHAPTER_SYSTEM_PROMPT,
    signal: deps.signal,
    onProgress: report,
  });
  // 旧稿重写只有完整成功才可替换。中断、停止和过短返回均须保护已写正文。
  const rewriting = req.mode === 'expand' && req.chapter.content.trim().length > 0;
  if (rewriting && (written.warning || deps.signal?.aborted)) {
    throw new Error('重写没有完成，原来的正文已保留。');
  }
  const result = !written.warning ? await checkFacts(written) : written;
  if (rewriting && deps.signal?.aborted) throw new Error('已停止重写，保留原来的正文。');
  return skillIds ? { ...result, skillIds } : result;
}
