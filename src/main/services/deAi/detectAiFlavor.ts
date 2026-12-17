import type { AiDetectionReport, AiMetricsBreakdown, AiSentenceIssue } from '../../../shared/types';
import { CLICHE_PATTERNS_PART1 } from './clichePatterns';
import { CLICHE_PATTERNS_PART2 } from './clichePatternsPart2';
import { CLICHE_PATTERNS_PART3 } from './clichePatternsPart3';
import { COLLOQUIAL_MARKERS, VIVID_ACTION_MARKERS } from './markers';
import { computeRepetitionScore } from './repetition';
import {
  clamp,
  computeBurstinessScore,
  computeDialogueRatio,
  escapeRegExp,
  normalizeCustomCliches,
  splitIntoSentences,
  toRiskLevel,
} from './textUtils';

const CLICHE_PATTERNS = [
  ...CLICHE_PATTERNS_PART1,
  ...CLICHE_PATTERNS_PART2,
  ...CLICHE_PATTERNS_PART3,
];

export function detectAiFlavor(text: string, customCliches?: readonly string[]): AiDetectionReport {
  const analyzedAt = new Date().toISOString();
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  const charCount = cleaned.replace(/\s+/g, '').length;
  const normalizedCustom = normalizeCustomCliches(customCliches);

  if (charCount === 0) {
    return {
      overallScore: 0,
      riskLevel: 'low',
      charCount: 0,
      sentenceCount: 0,
      metrics: {
        burstinessScore: 50,
        clicheDensity: 0,
        preachyScore: 0,
        dialogueRatio: 0,
        actionWeaveScore: 50,
        colloquialScore: 50,
      },
      topFlags: [],
      sentences: [],
      repetitionScore: 0,
      customClicheHits: [],
      analyzedAt,
    };
  }

  const sentenceStrings = splitIntoSentences(cleaned);
  const sentenceCount = sentenceStrings.length;

  let totalClicheHits = 0;
  let clicheSentenceCount = 0;
  let preachyHits = 0;
  let stiffTagHits = 0;
  let expressionHits = 0;
  let atmosphereHits = 0;
  let transitionHits = 0;
  const sampleCliches: string[] = [];
  const customHitSet = new Set<string>();

  const sentences: AiSentenceIssue[] = sentenceStrings.map((sentence, idx) => {
    const matchedCliches: string[] = [];
    const reasons: string[] = [];
    const suggestions: string[] = [];
    let riskScore = 0;

    for (const rule of CLICHE_PATTERNS) {
      const flags = rule.regex.flags.includes('g') ? rule.regex.flags : `${rule.regex.flags}g`;
      const matcher = new RegExp(rule.regex.source, flags);
      const matches = sentence.match(matcher);
      if (matches && matches.length > 0) {
        for (const matched of matches) {
          totalClicheHits += 1;
          if (!matchedCliches.includes(matched)) {
            matchedCliches.push(matched);
          }
          if (sampleCliches.length < 6 && !sampleCliches.includes(matched)) {
            sampleCliches.push(matched);
          }
          if (rule.category === 'preachy') preachyHits += 1;
          if (rule.category === 'transition') transitionHits += 1;
          if (rule.category === 'dialogueTag') stiffTagHits += 1;
          if (rule.category === 'expression') expressionHits += 1;
          if (rule.category === 'atmosphere') atmosphereHits += 1;
        }
        riskScore += rule.weight + (matches.length - 1) * 8;
        if (!reasons.includes(rule.reason)) {
          reasons.push(rule.reason);
        }
        if (!suggestions.includes(rule.suggestion)) {
          suggestions.push(rule.suggestion);
        }
      }
    }

    for (const customWord of normalizedCustom) {
      const matcher = new RegExp(escapeRegExp(customWord), 'g');
      const matches = sentence.match(matcher);
      if (matches && matches.length > 0) {
        customHitSet.add(customWord);
        const alreadyCoveredByBuiltin = matchedCliches.some(
          (existing) => existing.includes(customWord) || customWord.includes(existing),
        );
        if (!alreadyCoveredByBuiltin) {
          totalClicheHits += matches.length;
          riskScore += 24 + (matches.length - 1) * 8;
        }
        if (!matchedCliches.includes(customWord)) {
          matchedCliches.push(customWord);
        }
        const customReason = `命中自定义违禁套话“${customWord}”`;
        if (!reasons.includes(customReason)) {
          reasons.push(customReason);
        }
        suggestions.push(`删除或用更贴合人物性格的具象动作替换“${customWord}”。`);
      }
    }

    const compactLen = sentence.replace(/\s+/g, '').length;
    if (compactLen >= 52 && matchedCliches.length > 0) {
      riskScore += 10;
      reasons.push('单句偏长且信息平铺，缺少短句节奏落差');
      suggestions.push('把长句拆成一长一短两句，让笑点或转折单独落地。');
    }

    if (matchedCliches.length > 0) {
      clicheSentenceCount += 1;
    }

    const finalRisk = clamp(riskScore, 0, 100);
    return {
      index: idx,
      text: sentence,
      riskScore: finalRisk,
      level: toRiskLevel(finalRisk),
      reasons: reasons.length > 0 ? reasons.slice(0, 3) : ['句式节奏自然，未命中明显 AI 套话'],
      matchedCliches,
      suggestion:
        suggestions.length > 0
          ? suggestions[0]
          : '当前句子较有网文语感，可保持该表达节奏。',
    };
  });

  const perHundredChars = Math.max(1, charCount / 100);
  const clicheRate = totalClicheHits / perHundredChars;
  const clicheDensity = clamp(
    clicheRate * 22 + (clicheSentenceCount / Math.max(1, sentenceCount)) * 32,
    0,
    100,
  );

  const hasSummaryEnding = /(?:从此(?:他|她|我)?踏上了|这让(?:他|她|我)明白了|命运的齿轮|一段传奇就此展开|第一生产力)/.test(
    cleaned,
  );
  const preachyScore = clamp(
    preachyHits * 24 + transitionHits * 15 + (hasSummaryEnding ? 22 : 0),
    0,
    100,
  );

  const burstinessScore = computeBurstinessScore(sentenceStrings);
  const dialogueRatio = computeDialogueRatio(cleaned);
  const repetitionScore = computeRepetitionScore(sentenceStrings);

  let vividActionHits = 0;
  for (const marker of VIVID_ACTION_MARKERS) {
    if (cleaned.includes(marker)) {
      vividActionHits += 1;
    }
  }
  const actionWeaveScore = clamp(
    54 + vividActionHits * 7 - stiffTagHits * 18 - (expressionHits + atmosphereHits) * 5,
    8,
    98,
  );

  let colloquialHits = 0;
  for (const marker of COLLOQUIAL_MARKERS) {
    if (cleaned.includes(marker)) {
      colloquialHits += 1;
    }
  }
  const colloquialScore = clamp(
    44 + colloquialHits * 6 - transitionHits * 10 - preachyHits * 11 - expressionHits * 4,
    8,
    98,
  );

  const metrics: AiMetricsBreakdown = {
    burstinessScore,
    clicheDensity,
    preachyScore,
    dialogueRatio,
    actionWeaveScore,
    colloquialScore,
  };

  const emDashCount = (cleaned.match(/——/g) ?? []).length;
  const emDashPerK = charCount > 0 ? (emDashCount / charCount) * 1000 : 0;
  const emDashPenalty = emDashCount >= 3 && emDashPerK >= 4.5 ? Math.min(10, emDashCount * 2) : 0;

  const microAdverbCount = (cleaned.match(/微微|一丝|一抹|缓缓/g) ?? []).length;
  const microAdverbPerK = charCount > 0 ? (microAdverbCount / charCount) * 1000 : 0;
  const microAdverbPenalty =
    microAdverbCount >= 4 && microAdverbPerK >= 6 ? Math.min(10, Math.round(microAdverbCount * 1.5)) : 0;

  const wallOfTextPenalty = sentenceCount >= 4 && dialogueRatio === 0 ? 4 : 0;
  const repetitionPenalty = repetitionScore >= 40 ? Math.round((repetitionScore - 35) * 0.14) : 0;
  const rawOverall =
    clicheDensity * 0.36 +
    preachyScore * 0.24 +
    (100 - burstinessScore) * 0.14 +
    (100 - actionWeaveScore) * 0.14 +
    (100 - colloquialScore) * 0.12 +
    wallOfTextPenalty +
    repetitionPenalty +
    emDashPenalty +
    microAdverbPenalty;
  const overallScore = clamp(rawOverall, 0, 100);
  const riskLevel = toRiskLevel(overallScore);

  const topFlags: string[] = [];
  if (totalClicheHits >= 3) {
    const examples = sampleCliches.slice(0, 3).map((item) => `“${item}”`).join('、');
    topFlags.push(`高频 AI 表达套话集中出现（共 ${totalClicheHits} 处，如 ${examples}）`);
  }
  if (customHitSet.size > 0) {
    const list = Array.from(customHitSet).slice(0, 4).map((w) => `“${w}”`).join('、');
    topFlags.push(`命中自定义违禁套话词库（${list}）`);
  }
  if (emDashPenalty > 0) {
    topFlags.push(`破折号“——”高频滥用（共 ${emDashCount} 处），建议改用短句或逗号自然断句`);
  }
  if (microAdverbPenalty > 0) {
    topFlags.push(
      `微幅副词过载（“微微/一丝/一抹/缓缓”共 ${microAdverbCount} 处），建议删减修饰词改用硬朗动词`,
    );
  }
  if (preachyScore >= 35) {
    topFlags.push('存在明显议论文过渡词或上帝视角说教收尾（削弱网文代入感）');
  }
  if (stiffTagHits > 0 || actionWeaveScore < 45) {
    topFlags.push('对话标签偏僵硬，缺少鲜活的肢体微动作穿插');
  }
  if (burstinessScore < 48) {
    topFlags.push('句长分布偏均匀，缺少短句爆点与节奏急刹车');
  }
  if (repetitionScore >= 45) {
    topFlags.push(`句首或短语结构重复度偏高（重复度 ${repetitionScore}），建议错开句式起手`);
  }
  if (colloquialScore < 45) {
    topFlags.push('书面腔偏重，网文口语网感与吐槽张力不足');
  }

  return {
    overallScore,
    riskLevel,
    charCount,
    sentenceCount,
    metrics,
    topFlags,
    sentences,
    repetitionScore,
    customClicheHits: Array.from(customHitSet),
    analyzedAt,
  };
}
