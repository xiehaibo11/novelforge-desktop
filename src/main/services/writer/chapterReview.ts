// 主编审稿诊断：本地质检报告 + 大模型深度审稿叠加（从 chapterRevise.ts 拆出以保持单职责 ≤ 100 行）。
import type { ChapterReviewReport, ChapterReviewRequest } from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, requireLlm } from '../llmClient';
import { formatCharacterSummary, formatOpenForeshadows } from './characters';
import type { WriterDeps } from './deps';
import { buildGenreCraftBlock, inspectChapterStyleHealth } from './genreCraftPack';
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

  const recentChaptersBlock = (() => {
    const prev = (deps.bookChapters ?? [])
      .filter((c) => c.chapterNo < req.chapter.chapterNo)
      .sort((a, b) => a.chapterNo - b.chapterNo)
      .slice(-3);
    if (prev.length === 0) return '';
    return [
      '【近 3 章剧情与爽点参照（专门核查本章是否套路同质化、重复打脸模板或章末钩子撞车）】',
      ...prev.map((c) => {
        const digest = (c.chapterSummary || c.outlinePayoff || c.outlineConflict || '').trim().slice(0, 120);
        return `- 第${c.chapterNo}章 ${c.title}：${digest || '无摘要'}`;
      }),
    ].join('\n');
  })();

  try {
    const raw = await callLlmChat(
      { ...llmConfig, cliEffort: 'medium' },
      [
        {
          role: 'system',
          content:
            '你是苛刻且专业的番茄爆款网文总编，严格按番茄官方教程与商业留存红线审稿：1) 商业毒点一票否决（drift/character）：无端降智吃闷亏、圣母放死敌、配角抢主角核心决策高光、或长篇偏离书名核心脑洞/金手指卖点造成预期诈骗；2) 首屏与节奏留存（pacing）：前 3 章必须检验前 150 字是否直入具体人物与危机；每章须有「新信息/关系变化/冲突升级」与具体小收获，情绪连压不超 3 章，对照近 3 章排查打脸/震惊/章末钩子同质化；3) 设定与逻辑硬伤（canon）：吃设定、人物串名、时间线算术错位、物件归属打架、金手指代价悄悄失效；4) 竖屏网感与细节（detail）：结合客观体检排查 ≥120 字大段砖块、满屏流水账单、AI翻译腔、高频招牌动作复读（如反复敲指节/顿半拍/深吸气）及非现代题材乱入现代词；5) 人物立意（character）：反派智商在线按私心反咬，配角不做纯夸主角工具人。只挑真问题，没毛病 issues 留空。严格只输出单个 JSON 对象，不要附加任何解释。',
        },
        {
          role: 'user',
          content: [
            `书名：《${req.project.title.replace(/^《|》$/g, '').trim()}》`,
            req.project.styles.length > 0 ? `作品标签：${req.project.styles.join('、')}` : '',
            req.project.premise.trim() ? `核心脑洞与主线：${req.project.premise.slice(0, 520)}` : '',
            req.project.goldenFinger.trim() ? `硬核金手指规则：${req.project.goldenFinger.slice(0, 420)}` : '',
            `本章标题：第 ${req.chapter.chapterNo} 章 ${req.chapter.title}`,
            `目标字数：${req.targetWords ?? 4000} 字（当前实写 ${countChars(trimmedContent)} 字）`,
            req.chapter.chapterNo <= 3 ? '【开篇首屏专项核查】本章属黄金前三章，务必重点核查前 150 字是否直入人物、处境与危机，严禁景物/简历/设定墙开场。' : '',
            `本章细纲：\n- Hook：${req.chapter.outlineHook}\n- 冲突：${req.chapter.outlineConflict}\n- 爽点：${req.chapter.outlinePayoff}\n- 金句：${req.chapter.memeLine}`,
            beatsBlock,
            recentChaptersBlock,
            inspectChapterStyleHealth(trimmedContent),
            buildGenreCraftBlock(req.project.styles, req.project.goldenFinger),
            `角色圣经：\n${formatCharacterSummary(req.characters, trimmedContent)}`,
            `未回收伏笔：\n${formatOpenForeshadows(req.openForeshadows, trimmedContent)}`,
            ledgerBlock,
            buildWriterSkillBlock(req.project, 'review', req.chapter.chapterNo),
            `待审查正文：\n${contentForReview}`,
            `请输出严格 JSON：{ "overallScore": 0-100, "titleAlignmentScore": 0-100, "detailRichnessScore": 0-100, "consistencyScore": 0-100, "verdict": "一句话总评（点出是否过签约质量线、脑洞卖点是否在线、有无商业毒点或套路重复）", "issues": [{ "category": "drift|canon|detail|character|pacing", "severity": "high|medium|low", "excerpt": "引用正文原句或位置", "problem": "一针见血指出问题", "fixSuggestion": "具体可执行的最小改法（不要求扩写拉长字数）" }] }`,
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
