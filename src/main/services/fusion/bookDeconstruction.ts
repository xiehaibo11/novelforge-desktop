import type { DeconstructedBook, DeconstructRequest, LlmConfig } from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, requireLlm } from '../llmClient';
import { buildLocalDeconstruction } from './localDeconstruction';
import { clamp, isRecord, toStringArray } from './utils';

export async function deconstructBookFlow(getLlmConfig: () => Promise<LlmConfig>, req: DeconstructRequest): Promise<DeconstructedBook> {
  // 只当骨架用（书目信息、目录）；钩子、金手指、节奏这些内容一律由 AI 写，写不出就报错
  const fallback = buildLocalDeconstruction(req);
  const llmConfig = await getLlmConfig();
  requireLlm(llmConfig);

  const { book } = req;
  const response = await callLlmChat(
    llmConfig,
    [
      {
        role: 'system',
        content:
          '你是资深中文网文拆书分析师，擅长结合全书多卷章节目录脉络、个人拆书笔记与作品简介，提炼爆款书的核心钩子、金手指模式、开篇与中后期长线节奏及玩梗技法。请严格返回单个 JSON 对象。',
      },
      {
        role: 'user',
        content: [
          `请深度拆解以下网文作品（结合全书目录架构与个人笔记，提炼开篇至中后期的完整节奏脉络）：`,
          `书名：${book.title}`,
          `作者：${book.author} | 分类：${book.category} | 标签：${book.tags.join('、')}`,
          `简介：${book.abstract}`,
          book.sampleText
            ? `全书目录结构 / 个人拆书笔记 / 参考样章：\n${book.sampleText.slice(0, 4800)}`
            : '',
          '请返回 JSON 对象，字段包括：coreHook(string), goldenFingerPattern(string), pacingBeats(4条string数组，前3条覆盖黄金三章、第4条提炼全书多卷中后期长线爽点循环), comedyAndMemeTechniques(3-4条string数组), protagonistArchetype(string), dialogueRatio(0-100整数), conflictDensity(0-100整数), tags(string数组)。',
        ]
          .filter((line) => line.length > 0)
          .join('\n'),
      },
    ],
    // 8 个字段的中文 JSON 常超 1400 token，被截断后就解析不出来
    3000,
  );

  const parsed = extractJsonFromLlmResponse(response);
  const coreHook = isRecord(parsed) && typeof parsed.coreHook === 'string' ? parsed.coreHook.trim() : '';
  const goldenFingerPattern =
    isRecord(parsed) && typeof parsed.goldenFingerPattern === 'string' ? parsed.goldenFingerPattern.trim() : '';
  const protagonistArchetype =
    isRecord(parsed) && typeof parsed.protagonistArchetype === 'string' ? parsed.protagonistArchetype.trim() : '';
  const pacingBeats = isRecord(parsed) ? toStringArray(parsed.pacingBeats, []).slice(0, 4) : [];
  if (!isRecord(parsed) || !coreHook || !goldenFingerPattern || !protagonistArchetype || pacingBeats.length === 0) {
    throw new Error('AI 返回的拆书结果缺核心卖点、金手指、主角人设或节奏脉络，这本书没有拆成，可以再试一次');
  }

  return {
    ...fallback,
    coreHook,
    goldenFingerPattern,
    pacingBeats,
    comedyAndMemeTechniques: toStringArray(parsed.comedyAndMemeTechniques, []).slice(0, 5),
    protagonistArchetype,
    dialogueRatio:
      typeof parsed.dialogueRatio === 'number' && Number.isFinite(parsed.dialogueRatio)
        ? clamp(parsed.dialogueRatio, 10, 90)
        : fallback.dialogueRatio,
    conflictDensity:
      typeof parsed.conflictDensity === 'number' && Number.isFinite(parsed.conflictDensity)
        ? clamp(parsed.conflictDensity, 20, 98)
        : fallback.conflictDensity,
    tags: toStringArray(parsed.tags, fallback.tags).slice(0, 6),
    mode: 'llm',
    analyzedAt: new Date().toISOString(),
  };
}
