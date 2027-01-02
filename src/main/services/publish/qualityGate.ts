import type { ChapterItem, ChapterQualityGateResult, PublishApiConfig } from '../../../shared/types';
import { chapterHold } from '../../../shared/chapterIntegrity';
import { diagnoseChapterTitle } from '../../../shared/chapterTitle';
import { cleanChapterForPublish } from '../../../shared/textFormat';
import { getPublishConfig } from './publishContext';
import type { PublishContext } from './publishContext';
import { countNonWsChars } from './publishFormat';

/** 单章质检规则（checkChaptersQuality 与 publishChapters 共用，保证两处判定一致）。 */
export function evaluateChapterQuality(
  ch: ChapterItem,
  config: PublishApiConfig,
): ChapterQualityGateResult {
  const cleaned = cleanChapterForPublish(ch.content, {
    autoCleanFormat: config.autoCleanFormat,
    indentParagraphs: false,
  });
  const wordCount = countNonWsChars(cleaned);
  const issues: string[] = [];
  const hold = chapterHold(ch);
  if (hold) issues.push(`需要作者复核：${hold}`);

  if (wordCount === 0) {
    issues.push('正文为空，无法发布');
  } else if (config.minWordCountGate > 0 && wordCount < config.minWordCountGate) {
    issues.push(`字数不足（当前 ${wordCount} 字 < 门禁 ${config.minWordCountGate} 字）`);
  }
  // 只认 AI 检测存下的分数；没检测过的不拦
  if (wordCount > 0 && ch.aiScore !== undefined && ch.aiScore > config.maxAiScoreGate) {
    issues.push(`AI 味评分偏高（${ch.aiScore} 分 > 阈值 ${config.maxAiScoreGate} 分，建议先精修）`);
  }
  for (const titleIssue of diagnoseChapterTitle(ch.title)) {
    if (!issues.includes(titleIssue)) {
      issues.push(titleIssue);
    }
  }

  return {
    chapterId: ch.id,
    chapterNo: ch.chapterNo,
    title: ch.title,
    wordCount,
    ...(ch.aiScore !== undefined ? { aiScore: ch.aiScore } : {}),
    passed: issues.length === 0,
    issues,
  };
}

export async function checkChaptersQuality(
  ctx: PublishContext,
  chapterIds: readonly string[],
): Promise<ChapterQualityGateResult[]> {
  const [{ chapters }, config] = await Promise.all([
    ctx.storage.getActiveProjectAndChapters(),
    getPublishConfig(ctx),
  ]);
  const idSet = new Set(chapterIds);
  const targets = chapterIds.length > 0 ? chapters.filter((c) => idSet.has(c.id)) : chapters;

  return targets.map((ch) => evaluateChapterQuality(ch, config));
}
