import type {
  AiDetectionReport,
  DeAiGenreProfile,
  DeAiIntensity,
  DeAiOptions,
  DeAiResult,
  LlmConfig,
} from '../../../shared/types';
import { CHAPTER_MIN_CHARS } from '../../../shared/constants';
import { WRITER_SKILL_MODULES } from '../../../shared/writerSkills';
import { callLlmChat, isLlmConfigured } from '../llmClient';
import { buildLineDiff } from './lineDiff';
import {
  computeWordCountDeltaPct,
  normalizeCustomCliches,
  splitTextIntoChunks,
  trimHalfWidthSpace,
} from './textUtils';

/**
 * LLM 改写的字数上限系数（相对原文长度）。提示词要求 light ±10%、medium ±15%，hardcore 未给区间；
 * 模型常有少量溢出，故放宽到 1.3 / 1.5；hardcore 允许“大幅”改写，取 1.8。
 */
const LLM_LENGTH_CAP: Record<DeAiIntensity, number> = { light: 1.3, medium: 1.5, hardcore: 1.8 };
/** 字数下限系数：去 AI 味只修表达，不许把正文改短成删稿 */
const LLM_LENGTH_FLOOR: Record<DeAiIntensity, number> = { light: 0.9, medium: 0.85, hardcore: 0.8 };

/** 平台必选规范（内容红线、分段标点），与写作工坊共用一份数据；开篇类只管剧情结构，精修不用 */
const PLATFORM_RULES = WRITER_SKILL_MODULES.filter((m) => m.mandatory && !m.openingOnly)
  .flatMap((m) => m.rules)
  .map((rule) => rule.replace(/[。；;.\s]+$/, ''))
  .join('；');

const countChars = (text: string): number => text.replace(/\s+/g, '').length;

/** 对话引号字符计数：改写后数量变化说明台词被改动或引号被吞 */
function countQuoteMarks(text: string): number {
  return (text.match(/[“”"「」]/g) ?? []).length;
}

export interface RewriteDeAiDeps {
  readonly getLlmConfig: () => Promise<LlmConfig>;
  readonly detectAiFlavor: (text: string, customCliches?: readonly string[]) => AiDetectionReport;
  readonly rewriteLocally: (
    text: string,
    options: DeAiOptions,
  ) => { rewrittenText: string; appliedRules: string[] };
}

export async function rewriteDeAiText(
  deps: RewriteDeAiDeps,
  text: string,
  options: DeAiOptions,
): Promise<DeAiResult> {
  const originalText = trimHalfWidthSpace(text.replace(/\r\n/g, '\n'));
  const customCliches = normalizeCustomCliches(options.customCliches);
  const beforeReport = deps.detectAiFlavor(originalText, customCliches);

  if (originalText.length === 0) {
    return {
      originalText: '',
      rewrittenText: '',
      beforeReport,
      afterReport: beforeReport,
      scoreDelta: 0,
      wordCountDeltaPct: 0,
      chunksProcessed: 0,
      appliedRules: [],
      diff: [],
      modeUsed: 'local',
    };
  }

  const originalChars = countChars(originalText);
  // 原文本就不足 4000 字（片段或短章）只按档位下限控字数，不强求
  const chapterFloor = originalChars >= CHAPTER_MIN_CHARS ? CHAPTER_MIN_CHARS : 0;
  const shortWarning = (text: string): string | undefined => {
    const chars = countChars(text);
    return chars < chapterFloor ? `精修后正文 ${chars} 字，少于单章 ${chapterFloor} 字，建议回写作工坊「一键补满」后再精修。` : undefined;
  };
  const joinWarnings = (...items: (string | undefined)[]): string | undefined =>
    items.filter((w): w is string => Boolean(w)).join(' ') || undefined;

  const buildLocalResult = (warning?: string): DeAiResult => {
    const local = deps.rewriteLocally(originalText, options);
    const afterReport = deps.detectAiFlavor(local.rewrittenText, customCliches);
    const combinedWarning = joinWarnings(warning, shortWarning(local.rewrittenText));
    return {
      originalText,
      rewrittenText: local.rewrittenText,
      beforeReport,
      afterReport,
      scoreDelta: afterReport.overallScore - beforeReport.overallScore,
      wordCountDeltaPct: computeWordCountDeltaPct(originalText, local.rewrittenText),
      chunksProcessed: 1,
      appliedRules: local.appliedRules,
      diff: buildLineDiff(originalText, local.rewrittenText),
      modeUsed: 'local',
      ...(combinedWarning ? { warning: combinedWarning } : {}),
    };
  };

  if (options.mode === 'llm') {
    try {
      const llmConfig = await deps.getLlmConfig();
      if (!isLlmConfigured(llmConfig)) {
        return buildLocalResult(
          '未检测到可用的大模型 API Key 或地址，已自动使用本地多阶段去 AI 味引擎改写。',
        );
      }

      const intensityGuide: Record<DeAiIntensity, string> = {
        // 字数只由下方「字数硬约束」规定，这里不再写 ±% 区间，免得和底线打架、白白触发重试
        light: '轻度润色：只清理明显 AI 套话和僵硬标签，尽量贴近原句结构。',
        medium: '标准去味：全面清理 AI 味表达、加入具体微动作、增强长短句交替节奏与网文口语感。',
        hardcore: '深度网文化：彻底打破 AI 翻译腔，大幅提升短句爆点、对话节奏与强网感，删掉一切说教升华。',
      };
      const genreGuide: Record<DeAiGenreProfile, string> = {
        general: '通用热门网文语感，紧凑自然、多微动作少旁白总结。',
        comedy: '轻喜剧风格，保留原文已有的笑点与吐槽，只把节奏修得更利落，不新增梗。',
        xuanhuan: '玄幻修仙风格，剔除书面八股与空洞威压套话，强化凌厉出招与具体异象画面。',
        urban: '都市爽文风格，贴近现代口语、对话利落干脆、打脸反差直给。',
        suspense: '悬疑惊悚风格，克制渲染，靠冷冽感官细节与短句停顿制造压迫感，避免轻浮网络段子。',
        romance: '言情甜虐风格，去油腻霸总套话，通过微妙动作与克制机锋对白制造拉扯感。',
      };
      const genreProfile: DeAiGenreProfile = options.genreProfile ?? 'general';
      const shouldChunk = options.chunkLongText !== false && originalText.length > 2400;
      const chunks = shouldChunk ? splitTextIntoChunks(originalText, 2400) : [originalText];
      const rewrittenChunks: string[] = [];
      const minTotal = Math.max(Math.ceil(originalChars * LLM_LENGTH_FLOOR[options.intensity]), chapterFloor);
      const localChunkNos: number[] = [];

      for (const [chunkIndex, chunk] of chunks.entries()) {
        const chunkChars = countChars(chunk);
        const minChunk = Math.ceil((chunkChars * minTotal) / Math.max(1, originalChars));
        const askLlm = async (retryNote: string): Promise<string> => {
          const llmOutput = await callLlmChat(
            llmConfig,
            [
              {
                role: 'system',
                content:
                  '你是顶级番茄爆款网文精修编辑，专攻中文小说“去AI味”。直接输出改写后的正文，严禁输出任何解释、标题或 Markdown 代码块。',
              },
              {
                role: 'user',
                content: [
                  retryNote,
                  `改写档位：${intensityGuide[options.intensity]}`,
                  `题材语感要求：${genreGuide[genreProfile]}`,
                  `对话保留要求：${options.preserveDialogue ? '必须严格保留引号内人物原话不变，只精修旁白与动作。' : '允许同步口语化精修人物对话，但不得改变核心意思。'}`,
                  '只修表达：不新增剧情、设定、人物、梗或吐槽，事件与信息量和原文保持一致。',
                  customCliches.length > 0
                    ? `绝对禁止出现的自定义套话词：${customCliches.join('、')}`
                    : '',
                  `风格标签：${options.styleTags.join('、') || '自然网文节奏'}`,
                  '反 AI 味硬禁词红线：严禁出现“不是……而是……”对称辩证句、成对破折号“——”插播、“薄唇/骨节分明/深邃的眼眸/微微蹙眉/带着一丝/仿佛过了一个世纪/这一刻他终于明白/命运的齿轮/总而言之/值得一提的是”；坚持 Show Don’t Tell，用具体动作、声音、物件细节和短句对话替代抽象情绪播报。',
                  `番茄平台规范（必须遵守）：${PLATFORM_RULES}`,
                  `字数硬约束：原文本段 ${chunkChars} 字，改写后不得少于 ${minChunk} 字；全章不少于 ${minTotal} 字，宁可多写具体动作与感官细节，也不许删减情节把字数改少。`,
                  `已检出主要 AI 味问题：${beforeReport.topFlags.join('；') || '优化节奏与口语感'}`,
                  `待改写原文：\n${chunk}`,
                ]
                  .filter((line) => line.length > 0)
                  .join('\n'),
              },
            ],
            // 中文约 1.85 token/字，原先固定 2600 会把 2400 字的段落截断、悄悄丢掉段尾
            Math.min(8000, Math.round(chunk.length * 2.2) + 400),
          );
          return llmOutput
            .replace(/^```(?:\w+)?\n?/g, '')
            .replace(/\n?```$/g, '')
            .trim();
        };

        let cleanedChunk = await askLlm('');
        if (countChars(cleanedChunk) < minChunk) {
          cleanedChunk = await askLlm(
            `上一版改写只有 ${countChars(cleanedChunk)} 字，删掉了原文内容。这次必须逐段保留原文全部情节、动作与对话，只改表达，输出完整的本段正文。`,
          );
        }
        if (countChars(cleanedChunk) < minChunk) {
          // 两次都写短：这一段用本地引擎处理，保住字数，其余段落仍用大模型结果
          rewrittenChunks.push(deps.rewriteLocally(chunk, options).rewrittenText);
          localChunkNos.push(chunkIndex + 1);
          continue;
        }
        if (cleanedChunk.length > Math.ceil(chunk.length * LLM_LENGTH_CAP[options.intensity])) {
          return buildLocalResult(
            `大模型返回内容超出字数上限（原文 ${chunk.length} 字，返回 ${cleanedChunk.length} 字），已自动回退至本地去 AI 味引擎。`,
          );
        }
        if (countQuoteMarks(cleanedChunk) !== countQuoteMarks(chunk)) {
          return buildLocalResult('大模型改写改动了对话引号，为保护台词原样，已自动回退至本地去 AI 味引擎。');
        }
        rewrittenChunks.push(cleanedChunk);
      }

      const localNote =
        localChunkNos.length > 0
          ? `第 ${localChunkNos.join('、')} 段大模型两次都改短了，为保住字数已改用本地引擎处理该段。`
          : undefined;
      if (localChunkNos.length === chunks.length) {
        return buildLocalResult(localNote);
      }
      const cleanedLlm = rewrittenChunks.join('\n').trim();
      const afterReport = deps.detectAiFlavor(cleanedLlm, customCliches);
      const warning = joinWarnings(localNote, shortWarning(cleanedLlm));
      return {
        originalText,
        rewrittenText: cleanedLlm,
        beforeReport,
        afterReport,
        scoreDelta: afterReport.overallScore - beforeReport.overallScore,
        wordCountDeltaPct: computeWordCountDeltaPct(originalText, cleanedLlm),
        chunksProcessed: chunks.length,
        appliedRules: [
          `大模型深度去 AI 味精修（${options.intensity} 档 · ${genreProfile}）`,
          ...(chunks.length > 1 ? [`长文自动分段精修（共 ${chunks.length} 段）`] : []),
          ...(customCliches.length > 0 ? [`已屏蔽 ${customCliches.length} 个自定义违禁套话词`] : []),
          options.preserveDialogue ? '保持核心人物台词原味' : '同步口语化打磨人物台词',
          `番茄平台规范：内容红线与分段标点，全章不少于 ${minTotal} 字`,
        ],
        diff: buildLineDiff(originalText, cleanedLlm),
        modeUsed: 'llm',
        ...(warning ? { warning } : {}),
      };
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : '大模型请求异常';
      return buildLocalResult(
        `大模型去 AI 味调用失败（${reason}），已自动回退至本地引擎完成改写。`,
      );
    }
  }

  return buildLocalResult();
}
