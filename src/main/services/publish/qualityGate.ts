import type { ChapterItem, ChapterQualityGateResult, PublishApiConfig } from '../../../shared/types';
import { cleanChapterForPublish } from '../../../shared/textFormat';
import type { DeAiService } from '../deAiService';
import { getPublishConfig } from './publishContext';
import type { PublishContext } from './publishContext';
import { countNonWsChars } from './publishFormat';

/** 单章质检规则（checkChaptersQuality 与 publishChapters 共用，保证两处判定一致）。 */
export function evaluateChapterQuality(
  ch: ChapterItem,
  config: PublishApiConfig,
  deAi: DeAiService,
): ChapterQualityGateResult {
  const cleaned = cleanChapterForPublish(ch.content, {
    autoCleanFormat: config.autoCleanFormat,
    indentParagraphs: false,
  });
  const wordCount = countNonWsChars(cleaned);
  const report = wordCount > 0 ? deAi.detectAiFlavor(cleaned) : null;
  const aiScore = report ? report.overallScore : 0;
  const issues: string[] = [];

  if (wordCount === 0) {
    issues.push('正文为空，无法发布');
  } else if (config.minWordCountGate > 0 && wordCount < config.minWordCountGate) {
    issues.push(`字数不足（当前 ${wordCount} 字 < 门禁 ${config.minWordCountGate} 字）`);
  }
  if (wordCount > 0 && aiScore > config.maxAiScoreGate) {
    issues.push(`AI 味评分偏高（${aiScore} 分 > 阈值 ${config.maxAiScoreGate} 分，建议先精修）`);
  }
  if (!ch.title.trim() || /待拟标题/.test(ch.title)) {
    issues.push('章节标题尚未正式拟定');
  }

  return {
    chapterId: ch.id,
    chapterNo: ch.chapterNo,
    title: ch.title,
    wordCount,
    aiScore,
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

  return targets.map((ch) => evaluateChapterQuality(ch, config, ctx.deAi));
}
