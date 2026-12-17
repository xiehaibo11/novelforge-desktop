import type { TitleCheckSourceId, TitleConflictMatch } from '../../../shared/types';
import { SIMILARITY_WARNING_THRESHOLD } from './constants';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function stripHtmlTags(raw: string): string {
  return raw.replace(/<[^>]+>/g, '').trim();
}

export function normalizeBookTitle(raw: string): string {
  return stripHtmlTags(raw)
    .replace(/[《》【】\[\]()（）<>「」『』]/g, '')
    .replace(/[，。！？：；、,.!?:;“”‘’'"~—…·\-_+=|\\/]+/g, '')
    .replace(/\s+/g, '')
    .toLowerCase();
}

export function stripTrailingParticles(norm: string): string {
  return norm.replace(/[了啊吧呢吗呀哦哇]+$/g, '');
}

export function isEffectiveExactTitleMatch(normA: string, normB: string): boolean {
  if (normA.length === 0 || normB.length === 0) {
    return false;
  }
  if (normA === normB) {
    return true;
  }
  const minLen = Math.min(normA.length, normB.length);
  if (minLen >= 6) {
    const baseA = stripTrailingParticles(normA);
    const baseB = stripTrailingParticles(normB);
    if (baseA.length >= 6 && baseA === baseB) {
      return true;
    }
  }
  return false;
}

export function longestCommonSubstringLen(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0 || n === 0) {
    return 0;
  }
  const dp = new Uint16Array(n + 1);
  let best = 0;
  for (let i = 1; i <= m; i += 1) {
    for (let j = n; j >= 1; j -= 1) {
      if (a.charCodeAt(i - 1) === b.charCodeAt(j - 1)) {
        const val = dp[j - 1] + 1;
        dp[j] = val;
        if (val > best) {
          best = val;
        }
      } else {
        dp[j] = 0;
      }
    }
  }
  return best;
}

export function bigramDice(a: string, b: string): number {
  if (a.length < 2 || b.length < 2) {
    return a === b ? 1 : 0;
  }
  const counts = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i += 1) {
    const bg = a.slice(i, i + 2);
    counts.set(bg, (counts.get(bg) ?? 0) + 1);
  }
  let overlap = 0;
  for (let i = 0; i < b.length - 1; i += 1) {
    const bg = b.slice(i, i + 2);
    const cur = counts.get(bg) ?? 0;
    if (cur > 0) {
      overlap += 1;
      counts.set(bg, cur - 1);
    }
  }
  return (2 * overlap) / (a.length - 1 + (b.length - 1));
}

export function computeTitleSimilarity(rawA: string, rawB: string): number {
  const normA = normalizeBookTitle(rawA);
  const normB = normalizeBookTitle(rawB);
  if (normA.length === 0 || normB.length === 0) {
    return 0;
  }
  if (normA === normB) {
    return 100;
  }
  if (isEffectiveExactTitleMatch(normA, normB)) {
    return 97;
  }
  const dice = bigramDice(normA, normB);
  const lcs = longestCommonSubstringLen(normA, normB);
  const lcsRatio = lcs / Math.max(normA.length, normB.length);
  const blended = dice * 0.65 + lcsRatio * 0.35;
  return Math.min(95, Math.max(0, Math.round(blended * 100)));
}

export function evaluateCandidateHit(
  source: TitleCheckSourceId,
  sourceLabel: string,
  targetNorm: string,
  matchedTitleRaw: string,
  author?: string,
  category?: string,
): TitleConflictMatch | null {
  const matchedTitle = stripHtmlTags(matchedTitleRaw);
  const matchedNorm = normalizeBookTitle(matchedTitle);
  if (matchedNorm.length === 0) {
    return null;
  }
  const exact = isEffectiveExactTitleMatch(targetNorm, matchedNorm);
  const similarity = exact ? 100 : computeTitleSimilarity(targetNorm, matchedNorm);
  if (!exact && similarity < SIMILARITY_WARNING_THRESHOLD) {
    return null;
  }
  return {
    source,
    sourceLabel,
    matchedTitle,
    ...(author && author.trim().length > 0 ? { author: author.trim() } : {}),
    ...(category && category.trim().length > 0 ? { category: category.trim() } : {}),
    similarity,
    matchType: exact ? 'exact' : 'similar',
  };
}
