// 把 AI 的检测回复整理成报告：编号切句、校验回复、合并各段结果。
import type { AiDetectionReport, AiMetricsBreakdown, AiSentenceIssue } from '../../../shared/types';
import { clamp, countChars, isRecord } from '../writer/textUtils';
import { computeDialogueRatio, splitIntoSentences, toRiskLevel } from './textUtils';

export interface NumberedSentence {
  /** 在正文里是第几行（按 \n 切，从 0 开始） */
  readonly line: number;
  readonly text: string;
}

export type SentenceFinding = Omit<AiSentenceIssue, 'index' | 'text'>;

export interface AiVerdict {
  readonly score: number;
  readonly metrics: Omit<AiMetricsBreakdown, 'dialogueRatio'>;
  readonly flags: readonly string[];
  readonly issues: ReadonlyMap<number, SentenceFinding>;
  /** 复查改稿时，AI 认为没变好、该留原文的行号 */
  readonly keepOriginal: readonly number[];
}

/** 低于这个分的句子不算问题，AI 顺手列出来也不采用 */
const MIN_ISSUE_SCORE = 35;
const CUSTOM_WORD_SCORE = 70;

export function listSentences(text: string): NumberedSentence[] {
  return text.split('\n').flatMap((line, index) => splitIntoSentences(line).map((s) => ({ line: index, text: s })));
}

function readScore(raw: unknown): number {
  const value = Number(raw);
  if (raw === null || raw === '' || !Number.isFinite(value)) throw new Error('AI 没有按要求给出检测结果，请重试一次');
  return clamp(value, 0, 100);
}

const readStrings = (raw: unknown, max: number): string[] =>
  Array.isArray(raw)
    ? raw.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim()).slice(0, max)
    : [];

/** 校验 AI 的检测回复；编号对不上的问题句丢掉，缺分数就抛错让上层重试 */
export function parseVerdict(raw: unknown, sentences: readonly NumberedSentence[]): AiVerdict {
  if (!isRecord(raw)) throw new Error('AI 没有按要求给出检测结果，请重试一次');
  const issues = new Map<number, SentenceFinding>();
  for (const item of Array.isArray(raw.issues) ? raw.issues : []) {
    if (!isRecord(item)) continue;
    const index = Number(item.n) - 1;
    const riskScore = clamp(Number(item.score) || 0, 0, 100);
    const sentence = sentences[index];
    if (!sentence || riskScore < MIN_ISSUE_SCORE) continue;
    issues.set(index, {
      riskScore,
      level: toRiskLevel(riskScore),
      reasons: typeof item.reason === 'string' && item.reason.trim() ? [item.reason.trim()] : [],
      matchedCliches: readStrings(item.words, 4).filter((w) => sentence.text.includes(w)),
      suggestion: typeof item.fix === 'string' ? item.fix.trim() : '',
    });
  }
  return {
    score: readScore(raw.score),
    metrics: {
      burstinessScore: readScore(raw.rhythm),
      clicheDensity: readScore(raw.cliche),
      preachyScore: readScore(raw.preachy),
      actionWeaveScore: readScore(raw.action),
      colloquialScore: readScore(raw.colloquial),
    },
    flags: readStrings(raw.flags, 5),
    issues,
    keepOriginal: Array.isArray(raw.keepOriginal) ? raw.keepOriginal.map((n) => Number(n) - 1).filter(Number.isInteger) : [],
  };
}

/** 长文分几次检测时，分数按各段字数加权平均，问题句直接并起来 */
export function mergeVerdicts(parts: readonly { readonly verdict: AiVerdict; readonly chars: number }[]): AiVerdict {
  const total = Math.max(1, parts.reduce((sum, p) => sum + p.chars, 0));
  const average = (pick: (v: AiVerdict) => number): number =>
    Math.round(parts.reduce((sum, p) => sum + pick(p.verdict) * p.chars, 0) / total);
  return {
    score: average((v) => v.score),
    metrics: {
      burstinessScore: average((v) => v.metrics.burstinessScore),
      clicheDensity: average((v) => v.metrics.clicheDensity),
      preachyScore: average((v) => v.metrics.preachyScore),
      actionWeaveScore: average((v) => v.metrics.actionWeaveScore),
      colloquialScore: average((v) => v.metrics.colloquialScore),
    },
    flags: [...new Set(parts.flatMap((p) => p.verdict.flags))].slice(0, 6),
    issues: new Map(parts.flatMap((p) => [...p.verdict.issues])),
    keepOriginal: parts.flatMap((p) => p.verdict.keepOriginal),
  };
}

export function buildReport(
  text: string,
  sentences: readonly NumberedSentence[],
  verdict: AiVerdict,
  customCliches: readonly string[],
): AiDetectionReport {
  const rows = sentences.map(({ text: sentence }, index): AiSentenceIssue => {
    const found = verdict.issues.get(index);
    // 违禁词是作者自己定的，必须一个不漏，按原文逐字查
    const banned = customCliches.filter((w) => sentence.includes(w));
    const riskScore = Math.max(found?.riskScore ?? 0, banned.length > 0 ? CUSTOM_WORD_SCORE : 0);
    return {
      index,
      text: sentence,
      riskScore,
      level: toRiskLevel(riskScore),
      reasons: [...(found?.reasons ?? []), ...(banned.length > 0 ? ['用了你设的违禁词'] : [])],
      matchedCliches: [...new Set([...banned, ...(found?.matchedCliches ?? [])])],
      suggestion: found?.suggestion || (banned.length > 0 ? `把「${banned.join('、')}」换成别的说法。` : ''),
    };
  });
  const customHits = customCliches.filter((w) => text.includes(w));
  return {
    overallScore: verdict.score,
    riskLevel: toRiskLevel(verdict.score),
    charCount: countChars(text),
    sentenceCount: sentences.length,
    metrics: { ...verdict.metrics, dialogueRatio: computeDialogueRatio(text) },
    topFlags: [...verdict.flags, ...(customHits.length > 0 ? [`用了你设的违禁词：${customHits.join('、')}`] : [])],
    sentences: rows,
    customClicheHits: customHits,
    analyzedAt: new Date().toISOString(),
  };
}
