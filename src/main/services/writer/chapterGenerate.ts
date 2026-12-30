import type {
  ChapterGenerateRequest,
  ChapterGenerateResponse,
  ChapterSceneBeat,
  ContinuationDirection,
  PlanSceneBeatsRequest,
  PlanSceneBeatsResponse,
  WriterProgressEvent,
} from '../../../shared/types';
import { isLlmConfigured } from '../llmClient';
import { buildActPlan } from './actPlan';
import { runActRelay } from './actRelay';
import { CHAPTER_SYSTEM_PROMPT, buildChapterSharedContextLines } from './chapterPrompt';
import { DEFAULT_CHAPTER_TARGET_WORDS, DEFAULT_CONTINUE_TARGET_WORDS } from './constants';
import { buildContinueSegmentPlans } from './continuePlan';
import type { WriterDeps } from './deps';
import { describeFix, fixConflicts } from './factCheck';
import { buildLocalContinueText, buildLocalExpandText } from './localGenerate';
import { buildLocalSceneBeats, isTemplateSceneBeats } from './sceneBeats';
import { clamp, countChars } from './textUtils';
import { extractTitleLocationAndKeywords } from './titleAnchors';

/** generateChapterText 的依赖：在 WriterDeps 之上还需分场规划能力 */
export interface ChapterGenerateDeps extends WriterDeps {
  readonly planSceneBeats: (req: PlanSceneBeatsRequest) => Promise<PlanSceneBeatsResponse>;
}

/** 章节正文生成流程：本地回退、分场锁定、四幕接力与字数补足 */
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

  const buildLocalFallback = (warning?: string): ChapterGenerateResponse => {
    const localText =
      req.mode === 'continue'
        ? buildLocalContinueText(req, targetWords)
        : buildLocalExpandText(req, targetWords);
    return {
      text: localText,
      modeUsed: 'local',
      addedChars: countChars(localText),
      segmentsGenerated: req.mode === 'expand' && targetWords >= 3000 ? 4 : 1,
      ...(warning ? { warning } : {}),
    };
  };

  if (!req.useLlm) {
    return buildLocalFallback();
  }

  const llmConfig = await deps.getLlmConfig();
  if (!isLlmConfigured(llmConfig)) {
    return buildLocalFallback(
      '未检测到已配置的大模型 API Key / 会员登录，已使用本地极速创作引擎生成初稿。',
    );
  }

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
      const planned = await deps.planSceneBeats({
        chapter: req.chapter,
        project: req.project,
        characters: req.characters,
        openForeshadows: req.openForeshadows,
        storyLedger: req.storyLedger,
        previousChapterSummary: req.previousChapterSummary,
        nextChapterOutline: req.nextChapterOutline,
        avoidRepeatNote: req.avoidRepeatNote,
        useLlm: true,
      });
      if (planned.modeUsed === 'llm') {
        activeSceneBeats = planned.sceneBeats;
        newlyGeneratedBeats = planned.sceneBeats;
        skillIds = planned.skillIds;
      } else {
        // 没拆成就直接按细纲写，不拿固定模板顶替；写作进度里一直标明，别让作者蒙在鼓里
        report = (event) => onProgress?.({ ...event, stageTitle: `${event.stageTitle}（分场没拆成，直接按细纲写）` });
      }
    } else if (!activeSceneBeats) {
      // 零额外开销：根据章节标题地点与细纲构造确定性分场锚点，照样锁死标题场景防跑偏
      activeSceneBeats = buildLocalSceneBeats({
        chapter: req.chapter,
        project: req.project,
        characters: req.characters,
        openForeshadows: req.openForeshadows,
        storyLedger: req.storyLedger,
        previousChapterSummary: req.previousChapterSummary,
        nextChapterOutline: req.nextChapterOutline,
        useLlm: false,
      });
    }
  }

  /** 核对只是锦上添花：没查成或作者点了停止，就用写好的原稿 */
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
      return deps.signal?.aborted ? draft : { ...draft, factCheckFailed: true };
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
    buildLocalFallback,
    signal: deps.signal,
    onProgress: report,
  });
  const result = written.modeUsed === 'llm' && !written.warning ? await checkFacts(written) : written;
  return skillIds ? { ...result, skillIds } : result;
}
