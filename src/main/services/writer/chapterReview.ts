// 主编审稿诊断：本地质检报告 + 大模型深度审稿叠加（从 chapterRevise.ts 拆出以保持单职责 ≤ 100 行）。
import type { ChapterReviewReport, ChapterReviewRequest } from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, isLlmConfigured } from '../llmClient';
import { formatCharacterSummary, formatOpenForeshadows } from './characters';
import type { WriterDeps } from './deps';
import { preferFastCliJsonConfig } from './deps';
import { buildLocalChapterReview } from './localReview';
import { normalizeReviewReport } from './reviewNormalize';
import { formatSceneBeatsOverview } from './sceneBeats';
import { buildWriterSkillBlock } from './skillBlock';
import { formatStoryLedgerContext } from './storyLedger';
import { countChars } from './textUtils';

/** 主编审稿：本地质检报告，配置大模型时叠加深度审稿 */
export async function reviewChapter(
  deps: WriterDeps,
  req: ChapterReviewRequest,
): Promise<ChapterReviewReport> {
  const localReport = buildLocalChapterReview(req);
  if (!req.useLlm || countChars(req.chapter.content) === 0) {
    return localReport;
  }

  const llmConfig = await deps.getLlmConfig();
  if (!isLlmConfigured(llmConfig)) {
    return {
      ...localReport,
      warning: '未配置大模型，已使用本地主编质检规则完成标题贴合、设定一致性与细节密度诊断。',
    };
  }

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
      { ...preferFastCliJsonConfig(llmConfig), cliEffort: 'medium' },
      [
        {
          role: 'system',
          content:
            '你是苛刻且专业的爆款网文总编，专门审查 AI 写出来的网文章节是否存在：1) 标题/细纲与正文跑偏（例如标题写废丹房开局但正文跑去演武场）；2) 吃设定、人物串名、道具凭空出现或战力矛盾；3) 宏观概括偷懒、缺乏五感与微动作细节；4) 节奏注水或过度超字数。严格只输出单个 JSON 对象，不要附加任何解释。',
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
    return normalizeReviewReport(parsed, localReport);
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : '请求失败';
    return {
      ...localReport,
      warning: `大模型深度审稿失败（${reason}），已返回本地主编质检报告。`,
    };
  }
}
