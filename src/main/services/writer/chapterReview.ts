// 主编审稿诊断：本地质检报告 + 大模型深度审稿叠加（从 chapterRevise.ts 拆出以保持单职责 ≤ 100 行）。
import type { ChapterReviewReport, ChapterReviewRequest } from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, requireLlm } from '../llmClient';
import { formatCharacterSummary, formatOpenForeshadows } from './characters';
import type { WriterDeps } from './deps';
import { buildLocalChapterReview } from './localReview';
import { normalizeReviewReport } from './reviewNormalize';
import { formatSceneBeatsOverview } from './sceneBeats';
import { buildWriterSkillBlock } from './skillBlock';
import { formatStoryLedgerContext } from './storyLedger';
import { countChars, isRecord } from './textUtils';

/** 主编审稿：本地质检报告，配置大模型时叠加深度审稿 */
export async function reviewChapter(
  deps: WriterDeps,
  req: ChapterReviewRequest,
): Promise<ChapterReviewReport> {
  // 本地这份只在空章时原样返回，以及给 AI 漏填的分数垫底；审稿意见由 AI 出，出不来就报错
  const localReport = buildLocalChapterReview(req);
  if (countChars(req.chapter.content) === 0) {
    return localReport;
  }

  const llmConfig = await deps.getLlmConfig();
  requireLlm(llmConfig);

  const ledgerBlock = formatStoryLedgerContext(req.storyLedger);
  const beatsBlock =
    req.chapter.sceneBeats && req.chapter.sceneBeats.length > 0
      ? `【本章锁定分场剧本】\n${formatSceneBeatsOverview(req.chapter.sceneBeats)}`
      : '';
  const trimmedContent = req.chapter.content.trim();
  const contentForReview =
    trimmedContent.length > 6800
      ? `${trimmedContent.slice(0, 3600)}\n\n……（中段已省略 ${trimmedContent.length - 6400} 字）……\n\n${trimmedContent.slice(-2800)}`
      : trimmedContent;

  try {
    const raw = await callLlmChat(
      { ...llmConfig, cliEffort: 'medium' },
      [
        {
          role: 'system',
          content:
            '你是苛刻且专业的爆款网文总编，专门审查 AI 写出来的网文章节是否存在：1) 标题/细纲与正文跑偏（例如标题写废丹房开局但正文跑去演武场）；2) 吃设定、人物串名、道具凭空出现或战力矛盾；3) 宏观概括偷懒（该写出来的交手和对话被一句话带过），或反过来描写堆砌：名词前叠两三个修饰词、整段氛围或设定介绍、迟迟不进事；4) 节奏注水或过度超字数。严格只输出单个 JSON 对象，不要附加任何解释。',
        },
        {
          role: 'user',
          content: [
            `书名：《${req.project.title.replace(/^《|》$/g, '').trim()}》`,
            `本章标题：第 ${req.chapter.chapterNo} 章 ${req.chapter.title}`,
            `目标字数：${req.targetWords ?? 4000} 字（当前实写 ${countChars(trimmedContent)} 字）`,
            `本章细纲：\n- Hook：${req.chapter.outlineHook}\n- 冲突：${req.chapter.outlineConflict}\n- 爽点：${req.chapter.outlinePayoff}\n- 金句：${req.chapter.memeLine}`,
            beatsBlock,
            `角色圣经：\n${formatCharacterSummary(req.characters, trimmedContent)}`,
            `未回收伏笔：\n${formatOpenForeshadows(req.openForeshadows, trimmedContent)}`,
            ledgerBlock,
            buildWriterSkillBlock(req.project, 'review', req.chapter.chapterNo),
            `待审查正文：\n${contentForReview}`,
            `请输出严格 JSON：{ "overallScore": 0-100, "titleAlignmentScore": 0-100, "detailRichnessScore": 0-100, "consistencyScore": 0-100, "verdict": "一句话总评", "issues": [{ "category": "drift|canon|detail|character|pacing", "severity": "high|medium|low", "excerpt": "引用正文原句或位置", "problem": "一针见血指出问题", "fixSuggestion": "具体可执行的改法" }] }`,
          ]
            .filter((line) => line.length > 0)
            .join('\n\n'),
        },
      ],
      1500,
    );

    const parsed = extractJsonFromLlmResponse(raw);
    if (!isRecord(parsed)) throw new Error('AI 返回的审稿结果看不懂');
    const hasScore = ['overallScore', 'titleAlignmentScore', 'detailRichnessScore', 'consistencyScore'].some(
      (k) => typeof parsed[k] === 'number' && Number.isFinite(parsed[k]),
    );
    const hasVerdict = typeof parsed.verdict === 'string' && parsed.verdict.trim().length > 0;
    if (!hasScore && !hasVerdict) throw new Error('AI 返回的审稿结果缺评分与总评');
    return normalizeReviewReport(parsed, localReport);
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : '请求失败';
    throw new Error(`AI 审稿没审成（${reason}），可以再点一次`);
  }
}
