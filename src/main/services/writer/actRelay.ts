import type {
  ChapterGenerateRequest,
  ChapterGenerateResponse,
  ChapterSceneBeat,
  LlmConfig,
  WriterProgressEvent,
} from '../../../shared/types';
import { stripAiNotes } from '../../../shared/textFormat';
import { callLlmChat } from '../llmClient';
import type { ActSpec } from './actPlan';
import { PROSE_NATURALNESS_TAIL_ANCHOR } from './chapterPrompt';
import { buildPriorActsDigest } from './sceneBeats';
import { clamp, countChars } from './textUtils';

/** 写后几幕时带上本章已写的全文：只给开头结尾的话，同一条消息会报两遍，规矩、日子、气味前后也会说得不一样 */
const CHAPTER_SO_FAR = 6000;

export function cleanChapterChunk(raw: string): string {
  return stripAiNotes(raw)
    .replace(/^```(?:\w+)?\n?/g, '')
    .replace(/\n?```$/g, '')
    // 只删整行像标题的短行（不含句末标点），避免误删以「第二段路…」开头的正文
    .replace(/^[ \t]*(?:#{1,4}[ \t]*)?(?:【[^】\n]{0,30}】|第[一二三四五六七八九十\d]+[幕节段部分][^\n。！？，,.!?]{0,24}|第\s*\d+\s*章[^\n。！？，,.!?]{0,40})[ \t]*\n+/g, '')
    .trim();
}

export interface ActRelayArgs {
  readonly req: ChapterGenerateRequest;
  readonly llmConfig: LlmConfig;
  readonly targetWords: number;
  readonly plans: readonly ActSpec[];
  readonly activeSceneBeats: ChapterSceneBeat[] | undefined;
  readonly newlyGeneratedBeats: ChapterSceneBeat[] | undefined;
  readonly sharedContextLines: readonly string[];
  readonly systemPrompt: string;
  readonly buildLocalFallback: (warning?: string) => ChapterGenerateResponse;
  readonly signal?: AbortSignal;
  readonly onProgress?: (event: WriterProgressEvent) => void;
}

/** 四幕接力：逐幕调用大模型，失败或过短时保留已写幕或回退本地引擎；末尾按需补足字数 */
export async function runActRelay(args: ActRelayArgs): Promise<ChapterGenerateResponse> {
  const {
    req,
    llmConfig,
    targetWords,
    plans,
    activeSceneBeats,
    newlyGeneratedBeats,
    sharedContextLines,
    systemPrompt,
    buildLocalFallback,
    signal,
    onProgress,
  } = args;
  const segments: string[] = [];
  let runningChapterTail = req.mode === 'continue' ? req.chapter.content.trim().slice(-CHAPTER_SO_FAR) : '';

  for (let idx = 0; idx < plans.length; idx += 1) {
    const plan = plans[idx];
    const existingPartial = segments.join('\n\n');
    const writtenSoFar = countChars(existingPartial);

    // 动态字数预算控流：实时按剩余目标字数分配本幕配额，彻底杜绝单章飙到 7000+ 字注水
    const remainingRatioSum = plans.slice(idx).reduce((sum, p) => sum + p.ratio, 0) || 1;
    const remainingBudget = Math.max(450, targetWords - writtenSoFar);
    const rawActTarget =
      idx === 0
        ? Math.round(targetWords * plan.ratio)
        : Math.round(remainingBudget * (plan.ratio / remainingRatioSum));
    const actTarget = clamp(rawActTarget, 450, Math.max(1250, Math.round(targetWords * 0.34)));
    const actMax = Math.round(actTarget * 1.12);

    onProgress?.({
      chapterId: req.chapter.id,
      mode: req.mode,
      stageIndex: idx + 1,
      totalStages: plans.length,
      stageTitle: plan.title,
      accumulatedChars: writtenSoFar,
      targetWords,
      partialText: existingPartial,
    });

    const priorDigest = buildPriorActsDigest(segments, activeSceneBeats);

    const userPromptLines = [
      ...sharedContextLines,
      priorDigest,
      `当前写作阶段（${idx + 1}/${plans.length}）：${plan.title}`,
      `本段字数硬控指标：严格控制在 ${actTarget}–${actMax} 个中文字符之间（全章总目标 ${targetWords} 字，目前已写 ${writtenSoFar} 字；请把篇幅花在具象器物、感官细节、微动作与短句对话上，严禁注水超长，也严禁一笔带过或提前写到下一幕）。`,
      `本段剧情与分场要求：\n${plan.instruction}`,
      runningChapterTail.length > 0
        ? `本章已经写好的正文（请从最后一句话后无缝续写，严禁重复已写情节或重新开场；里面说过的规矩、日子、数目、东西的样子照着写，不改口，报过的消息不再报第二遍）：\n${runningChapterTail}`
        : req.chapter.chapterNo > 1 && req.previousChapterSummary?.trim()
          ? `这是第 ${req.chapter.chapterNo} 章正文第一段：紧接上一章结尾的时间、地点与人物状态往下写，不复述上一章情节，不再重新介绍主角来历和世界观，直接落笔切入本章具体场景、器物与动作。`
          : '这是本章正文开篇第一段，请直接落笔切入具体场景、器物与动作。',
      PROSE_NATURALNESS_TAIL_ANCHOR,
      '输出格式硬约束：只输出本段新增的小说正文，不要写章节标题、不要写“第一幕/承接上文”等标签、不要加任何解释或字数统计。',
    ].filter((line) => line.length > 0);

    try {
      const raw = await callLlmChat(
        llmConfig,
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPromptLines.join('\n\n') },
        ],
        Math.min(3200, Math.max(2000, Math.round(actMax * 1.85))),
        signal,
      );

      const cleaned = cleanChapterChunk(raw);
      if (cleaned.length < 40) {
        if (segments.length > 0) {
          const kept = segments.join('\n\n');
          return {
            text: kept,
            modeUsed: 'llm',
            addedChars: countChars(kept),
            segmentsGenerated: segments.length,
            ...(newlyGeneratedBeats ? { generatedSceneBeats: newlyGeneratedBeats } : {}),
            warning: `第 ${idx + 1} 幕返回内容过短，已保留前 ${segments.length} 幕共 ${countChars(kept)} 字，可点击「补满至 ${targetWords} 字」继续续写。`,
          };
        }
        throw new Error('返回正文过短');
      }

      segments.push(cleaned);
      const mergedNow = segments.join('\n\n');
      runningChapterTail =
        req.mode === 'continue'
          ? `${req.chapter.content.trim()}\n\n${mergedNow}`.slice(-CHAPTER_SO_FAR)
          : mergedNow.slice(-CHAPTER_SO_FAR);

      onProgress?.({
        chapterId: req.chapter.id,
        mode: req.mode,
        stageIndex: idx + 1,
        totalStages: plans.length,
        stageTitle: `${plan.title}（已完成）`,
        accumulatedChars: countChars(mergedNow),
        targetWords,
        partialText: mergedNow,
      });
    } catch (err: unknown) {
      // 停止时一幕都没写完，或正在重写已有正文：什么都不写入，不拿半章盖掉原来的整章
      const rewriting = req.mode === 'expand' && req.chapter.content.trim().length > 0;
      if (signal?.aborted && (segments.length === 0 || rewriting)) throw err;
      const reason = signal?.aborted ? '你点了停止' : err instanceof Error ? err.message : '大模型请求失败';
      if (segments.length > 0) {
        const kept = segments.join('\n\n');
        return {
          text: kept,
          modeUsed: 'llm',
          addedChars: countChars(kept),
          segmentsGenerated: segments.length,
          ...(newlyGeneratedBeats ? { generatedSceneBeats: newlyGeneratedBeats } : {}),
          warning: `第 ${idx + 1}/${plans.length} 幕调用中断（${reason}），已完整保留前 ${segments.length} 幕共 ${countChars(kept)} 字，点击「补满至 ${targetWords} 字」可无缝续完。`,
        };
      }
      if (req.requireLlm) throw new Error(`${reason}。本章还空着，没有写入任何内容`);
      return buildLocalFallback(`大模型写作调用失败（${reason}），已自动回退本地创作引擎。`);
    }
  }

  // 自动字数补足：四幕写完仍不够单章目标字数（模型常写得偏精炼），紧接章末追加延展，最多补两轮
  let combinedText = segments.join('\n\n');
  for (let round = 0; round < 2; round += 1) {
    const currentTotal = countChars(combinedText);
    if (plans.length < 3 || targetWords < 2800 || currentTotal < 600 || currentTotal >= targetWords) {
      break;
    }
    const shortage = clamp(targetWords - currentTotal, 600, 1400);
    onProgress?.({
      chapterId: req.chapter.id,
      mode: req.mode,
      stageIndex: plans.length,
      totalStages: plans.length,
      stageTitle: `自动补足字数（还差约 ${targetWords - currentTotal} 字）`,
      accumulatedChars: currentTotal,
      targetWords,
      partialText: combinedText,
    });

    try {
      const topUpRaw = await callLlmChat(
        llmConfig,
        [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              ...sharedContextLines,
              buildPriorActsDigest(segments, activeSceneBeats),
              `当前正文已写 ${currentTotal} 字，距离单章 ${targetWords} 字目标尚差约 ${targetWords - currentTotal} 字。`,
              `请紧接下方正文的末尾无缝延展约 ${shortage} 字：通过补充在场众人的后续反应、物品/筹码交割细节、隐藏人物露面或新的变故，用一件具体事件或半句未说完的话收尾，不做旁白总结。严禁重复前文，直接输出纯正文。`,
              PROSE_NATURALNESS_TAIL_ANCHOR,
              `本章已经写好的正文：\n${runningChapterTail}`,
            ]
              .filter((line) => line.length > 0)
              .join('\n\n'),
          },
        ],
        Math.min(4000, Math.max(1600, Math.round(shortage * 2.2) + 400)),
        signal,
      );
      const topUpClean = cleanChapterChunk(topUpRaw);
      if (countChars(topUpClean) < 120) {
        break;
      }
      segments.push(topUpClean);
      combinedText = segments.join('\n\n');
      runningChapterTail =
        req.mode === 'continue'
          ? `${req.chapter.content.trim()}\n\n${combinedText}`.slice(-CHAPTER_SO_FAR)
          : combinedText.slice(-CHAPTER_SO_FAR);
    } catch {
      // 补足失败不影响已生成的完整四幕正文
      break;
    }
  }

  return {
    text: combinedText,
    modeUsed: 'llm',
    addedChars: countChars(combinedText),
    segmentsGenerated: segments.length,
    ...(newlyGeneratedBeats ? { generatedSceneBeats: newlyGeneratedBeats } : {}),
  };
}
