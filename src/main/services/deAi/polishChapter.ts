// 发布中心的一键精修：去 AI 味、改错字病句、按番茄作家课堂润色，改好直接存进那一章，原文留底。
import { findOverusedPhrases } from '../../../shared/bookRepetition';
import { polishSkipReason, swapVersions } from '../../../shared/chapterPolish';
import { inferDeAiGenreProfile } from '../../../shared/deAiGenre';
import type { ChapterItem, ChapterPolishResult } from '../../../shared/types';
import type { DeAiService } from '../deAiService';
import type { StorageService } from '../storageService';
import { describeFix, fixConflicts } from '../writer/factCheck';
import { resolveDeAiLlmConfig } from './detectByAi';
import { trimHalfWidthSpace } from './textUtils';

export async function polishChapter(
  storage: StorageService,
  deAi: DeAiService,
  projectId: string,
  chapterId: string,
): Promise<ChapterPolishResult> {
  const { project, chapters, characters, storyLedger, settings } = await storage.loadWorkspace();
  const chapter = project.id === projectId ? chapters.find((c) => c.id === chapterId) : undefined;
  if (!chapter) throw new Error('当前作品里没有这一章，可能已经换了作品');
  const skipReason = polishSkipReason(chapter);
  if (skipReason) throw new Error(skipReason);

  // 先把和前文对不上的地方改掉再润色；没查成不影响润色
  const original = trimHalfWidthSpace(chapter.content.replace(/\r\n/g, '\n'));
  const checked = await fixConflicts(resolveDeAiLlmConfig(settings.llm), original, {
    chapterNo: chapter.chapterNo, priorChapters: chapters, characters, storyLedger,
  }).catch(() => null);
  const result = await deAi.rewriteDeAi(checked?.text ?? original, {
    intensity: 'medium',
    preserveDialogue: true,
    proofread: true,
    styleTags: project.styles,
    writerSkillIds: project.writerSkillIds,
    genreProfile: inferDeAiGenreProfile(project.styles),
    overusedPhrases: findOverusedPhrases(chapters, { project, characters, storyLedger })
      .map((p) => p.phrase)
      .filter((p) => chapter.content.includes(p)),
  });

  // 润色可能动到存疑的那句：一行还是一行，就改记润色后的那一行
  const [beforeLines, afterLines] = [checked?.text ?? original, result.rewrittenText].map((text) => text.split('\n'));
  const factDoubts = checked?.doubts.map(({ quote, why }) => ({
    why,
    quote: result.rewrittenText.includes(quote) ? quote : (afterLines[beforeLines.findIndex((l) => l.includes(quote))] ?? quote),
  }));

  let saved = false;
  const now = new Date().toISOString();
  const stored = await storage.updateChapter(projectId, chapterId, (prev): Partial<ChapterItem> => {
    // 精修要一两分钟，期间作者改过或已经发布，就不能覆盖
    if (prev.content !== chapter.content || prev.publishStatus === 'published') return {};
    saved = true;
    const aiScore = result.afterReport.overallScore;
    const noted = {
      aiScore, ...(factDoubts ? { factDoubts } : {}),
      ...(!checked && !prev.reviewReason ? { reviewReason: '精修时核对前文失败，发布前请确认改动。' } : {}),
    };
    if (result.rewrittenText === original) return noted;
    return {
      ...noted,
      content: result.rewrittenText,
      status: 'polished',
      otherVersion: {
        content: original,
        aiScore: result.beforeReport.overallScore,
        polishedAt: now,
      },
      updatedAt: now,
    };
  });
  if (!stored || !saved) throw new Error('精修期间这一章被改过或已发布，没有覆盖，保留了你的版本');
  return {
    chapter: stored,
    beforeScore: result.beforeReport.overallScore,
    afterScore: result.afterReport.overallScore,
    changedCount: result.changedCount,
    keptCount: result.keptCount,
    factFixes: checked?.fixes.map(describeFix) ?? [],
    factCheckFailed: checked === null,
  };
}

/** 在精修版和原文之间换；已发布的章不换 */
export async function swapPolishedChapter(storage: StorageService, projectId: string, chapterId: string): Promise<ChapterItem> {
  const stored = await storage.updateChapter(projectId, chapterId, (prev) =>
    prev.publishStatus === 'published' ? {} : swapVersions(prev, new Date().toISOString()),
  );
  if (!stored?.otherVersion) throw new Error('这一章没有可以换回的版本');
  if (stored.publishStatus === 'published') throw new Error('这一章已经发布，不能再换');
  return stored;
}
