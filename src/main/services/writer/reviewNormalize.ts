import type {
  ChapterReviewCategory,
  ChapterReviewIssue,
  ChapterReviewReport,
  ChapterReviewSeverity,
} from '../../../shared/types';
import { clamp, isRecord } from './textUtils';

export function targetChapterHint(targetWords: number): number {
  return clamp(targetWords, 1000, 6000);
}

export function normalizeReviewReport(
  raw: unknown,
  fallback: ChapterReviewReport,
): ChapterReviewReport {
  if (!isRecord(raw)) {
    return fallback;
  }
  const toScore = (val: unknown, fb: number): number =>
    typeof val === 'number' && Number.isFinite(val) ? clamp(val, 0, 100) : fb;
  const toCategory = (val: unknown): ChapterReviewCategory =>
    val === 'drift' || val === 'canon' || val === 'detail' || val === 'character' || val === 'pacing'
      ? val
      : 'detail';
  const toSeverity = (val: unknown): ChapterReviewSeverity =>
    val === 'high' || val === 'medium' || val === 'low' ? val : 'medium';

  const parsedIssues: ChapterReviewIssue[] = [];
  if (Array.isArray(raw.issues)) {
    for (const item of raw.issues.slice(0, 8)) {
      if (!isRecord(item)) continue;
      const problem = typeof item.problem === 'string' ? item.problem.trim() : '';
      if (!problem) continue;
      parsedIssues.push({
        category: toCategory(item.category),
        severity: toSeverity(item.severity),
        excerpt:
          typeof item.excerpt === 'string' && item.excerpt.trim().length > 0
            ? item.excerpt.trim().slice(0, 90)
            : '正文相关段落',
        problem: problem.slice(0, 160),
        fixSuggestion:
          typeof item.fixSuggestion === 'string' && item.fixSuggestion.trim().length > 0
            ? item.fixSuggestion.trim().slice(0, 180)
            : '补充具体感官细节并贴合本章细纲与设定修正。',
      });
    }
  }

  const titleAlignmentScore = toScore(raw.titleAlignmentScore, fallback.titleAlignmentScore);
  const detailRichnessScore = toScore(raw.detailRichnessScore, fallback.detailRichnessScore);
  const consistencyScore = toScore(raw.consistencyScore, fallback.consistencyScore);
  const overallScore = toScore(
    raw.overallScore,
    clamp(titleAlignmentScore * 0.36 + detailRichnessScore * 0.34 + consistencyScore * 0.3, 0, 100),
  );
  const verdict =
    typeof raw.verdict === 'string' && raw.verdict.trim().length > 0
      ? raw.verdict.trim().slice(0, 160)
      : fallback.verdict;

  return {
    overallScore,
    titleAlignmentScore,
    detailRichnessScore,
    consistencyScore,
    verdict,
    issues: parsedIssues.length > 0 ? parsedIssues : fallback.issues,
    modeUsed: 'llm',
    reviewedAt: new Date().toISOString(),
  };
}
