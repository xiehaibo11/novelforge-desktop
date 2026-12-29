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
import { buildLocalContinueText, buildLocalExpandText } from './localGenerate';
import { buildLocalSceneBeats } from './sceneBeats';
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
  let newlyGeneratedBeats: ChapterSceneBeat[] | undefined;

  if (req.mode === 'expand' && targetWords >= 2200) {
    if (!activeSceneBeats && req.autoPlanBeats) {
      onProgress?.({
        chapterId: req.chapter.id,
        mode: req.mode,
        stageIndex: 1,
        totalStages: 5,
        stageTitle: '第 0 步 · 拆解 4 幕分场剧本并锁定标题场景与感官细节',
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
        useLlm: true,
      });
      activeSceneBeats = planned.sceneBeats;
      newlyGeneratedBeats = planned.sceneBeats;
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

  const direction: ContinuationDirection = req.direction ?? 'fusion-auto';
  const sharedContextLines = buildChapterSharedContextLines(req);
  const plans =
    req.mode === 'expand'
      ? buildActPlan(req, targetWords, activeSceneBeats)
      : buildContinueSegmentPlans(direction, targetWords, req.customInstruction, req.fusionDna);
  return runActRelay({
    req,
    llmConfig,
    targetWords,
    plans,
    activeSceneBeats,
    newlyGeneratedBeats,
    sharedContextLines,
    systemPrompt: CHAPTER_SYSTEM_PROMPT,
    buildLocalFallback,
    onProgress,
  });
}
