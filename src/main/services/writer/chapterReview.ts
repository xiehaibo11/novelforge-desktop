// 主编审稿诊断：本地质检报告 + 大模型深度审稿叠加（从 chapterRevise.ts 拆出以保持单职责 ≤ 100 行）。
import type { ChapterReviewReport, ChapterReviewRequest } from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, requireLlm } from '../llmClient';
import { canonExcerpt, excerptWrittenProse, priorContext, recentReviewEvidence } from './chapterEvidence';
import { formatOpenForeshadows } from './characters';
import { STORY_CHECKS } from './continuityRules';
import type { WriterDeps } from './deps';
import { buildGenreCraftBlock, inspectChapterStyleHealth } from './genreCraftPack';
import { buildMasterCraftBlock } from './masterCraftPack';
import { buildWritingWeightDirective } from './writingWeightPrompt';
import { buildLocalChapterReview } from './localReview';
import { normalizeReviewReport } from './reviewNormalize';
import { formatSceneBeatsOverview } from './sceneBeats';
import { buildWriterSkillBlock } from './skillBlock';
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

  const { chapterNo } = req.chapter;
  const trimmedContent = req.chapter.content.trim();
  const { cast, ledgerBlock } = priorContext(chapterNo, req.characters, req.storyLedger, trimmedContent);
  const beatsBlock =
    req.chapter.sceneBeats && req.chapter.sceneBeats.length > 0
      ? `【本章锁定分场剧本】\n${formatSceneBeatsOverview(req.chapter.sceneBeats)}`
      : '';
  const sampled = trimmedContent.length > 6800;
  const contentForReview = sampled ? excerptWrittenProse(trimmedContent, 6600) : trimmedContent;
  const recentChaptersBlock = recentReviewEvidence(deps.bookChapters, chapterNo);

  try {
    const raw = await callLlmChat(
      { ...llmConfig, cliEffort: 'medium' },
      [
        {
          role: 'system',
          content: [
            '你是中文连载小说主编。教材、字数和风格偏好只供参考，不冒充平台签约门槛。只审实际写出的内容，细纲与分场是计划，不能充当已发生的证据。',
            '商业毒点一票否决仅适用于有实证的重大问题，如偏离主线、人物无故失智或主角丧失关键选择。检查标题兑现、能力代价、时间线、物件归属、重复套路和不合人物身份的对白。',
            '先找原文再提意见。章内矛盾或重复列出两处依据，跨章对照注明前文章号。分清猜测、谎言与事实，正常伏笔、职业习惯、必要账目不能仅凭重复词频判错。证据不足的疑点只在总评中说明待核，不交给精修自动改。',
            '仅输出单个 JSON 对象。只挑真问题，没毛病 issues 留空。',
          ].join('\n'),
        },
        {
          role: 'user',
          content: [
            `书名：《${req.project.title.replace(/^《|》$/g, '').trim()}》`,
            req.project.styles.length > 0 ? `作品标签：${req.project.styles.join('、')}` : '',
            req.project.premise.trim() ? `核心脑洞与主线：${canonExcerpt(req.project.premise, 520)}` : '',
            req.project.goldenFinger.trim() ? `硬核金手指规则：${canonExcerpt(req.project.goldenFinger, 520)}` : '',
            `本章标题：第 ${req.chapter.chapterNo} 章 ${req.chapter.title}`,
            `目标字数：${req.targetWords ?? 4000} 字（当前实写 ${countChars(trimmedContent)} 字）`,
            chapterNo <= 3 ? '【开篇首屏专项核查】能否看出谁要保住什么、遇到什么阻力？保留会影响后文的日常。' : '',
            `本章细纲：\n- Hook：${req.chapter.outlineHook}\n- 冲突：${req.chapter.outlineConflict}\n- 爽点：${req.chapter.outlinePayoff}\n- 金句：${req.chapter.memeLine}`,
            beatsBlock,
            recentChaptersBlock,
            inspectChapterStyleHealth(trimmedContent),
            buildGenreCraftBlock(req.project.styles, req.project.goldenFinger),
            buildMasterCraftBlock('review', req.chapter.chapterNo, req.project.styles),
            buildWritingWeightDirective('review', req.chapter.chapterNo, req.project.writingWeights),
            `角色圣经：\n${cast}`,
            `未回收伏笔：\n${formatOpenForeshadows(req.openForeshadows.filter((f) => f.plantedChapter <= chapterNo), trimmedContent)}`,
            ledgerBlock,
            buildWriterSkillBlock(req.project, 'review', req.chapter.chapterNo),
            STORY_CHECKS,
            sampled ? '本次只抽查首、中、尾节选，省略处不作判断，不得宣称已审全文。' : '',
            `待审查正文：\n${contentForReview}`,
            `请输出严格 JSON：{ "overallScore": 0-100, "titleAlignmentScore": 0-100, "detailRichnessScore": 0-100, "consistencyScore": 0-100, "verdict": "最值得保留的地方、首要修改点或待核疑点", "issues": [{ "category": "drift|canon|detail|character|pacing", "severity": "high|medium|low", "excerpt": "逐字摘录本章原句，勿引用细纲", "problem": "说明依据和对读者的影响", "fixSuggestion": "最小改法，保留原意与人物口气，不为凑字数加戏" }] }`,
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
    const report = normalizeReviewReport(parsed, localReport);
    return sampled ? { ...report, verdict: `仅抽查了首、中、尾节选。${report.verdict}` } : report;
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : '请求失败';
    throw new Error(`AI 审稿没审成（${reason}），可以再点一次`);
  }
}
