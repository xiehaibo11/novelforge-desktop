import type {
  DeconstructedBook,
  FusionBlueprint,
  FusionRequest,
  LlmConfig,
} from '../../../shared/types';
import { FUSION_GENRE_OPTIONS } from '../../../shared/constants';
import { callLlmChat, extractJsonFromLlmResponse, isLlmConfigured } from '../llmClient';
import { buildLocalFusion, parseLlmChapterBeats, parseLlmTitleIdeas } from './localFusion';
import { filterAndDiversifyTitles } from './titleIdeas';
import { extractSourceTitleForbiddenTerms } from './titleTokens';
import { normalizeBookTitle } from '../titleCheckService';
import { isRecord, toStringArray } from './utils';

/** 参考书目录里的非正文章节（感言、请假、公告等）不代表剧情 */
const NON_STORY_CHAPTER = /感言|请假|公告|上架|单章|番外|完本|求票/;

/**
 * 目录脉络摘要：本地拆书只有模板化的钩子与金手指，真正能说明这本书写什么的是章节目录
 * （如《神通者》的「神通骨」「神通前四境」「四大神通馆」）。前 30 章全给，后面均匀抽样，总量控制在 60 条内。
 */
export function buildDirectoryDigest(book: Pick<DeconstructedBook, 'sourceChapters'>, limit = 60): string {
  const titles = (book.sourceChapters ?? [])
    .map((ch) => ch.title.replace(/^第[\d零一二三四五六七八九十百千]+[章节回]\s*[:：]?\s*/, '').trim())
    .filter((t) => t.length > 0 && !NON_STORY_CHAPTER.test(t));
  if (titles.length <= limit) return titles.join('、');
  const head = titles.slice(0, limit / 2);
  const rest = titles.slice(limit / 2);
  const step = rest.length / (limit / 2);
  const sampled = Array.from({ length: limit / 2 }, (_, i) => rest[Math.floor(i * step)]);
  return [...head, ...sampled].join('、');
}

export async function generateFusionFlow(
  getLlmConfig: () => Promise<LlmConfig>,
  req: FusionRequest,
  sources: DeconstructedBook[],
): Promise<FusionBlueprint> {
  if (!req.useLlm) {
    return buildLocalFusion(req, sources);
  }

  // 读取设置失败与未配置同样回退本地引擎
  let llmConfig: LlmConfig | null = null;
  let readFailed = false;
  try {
    llmConfig = await getLlmConfig();
  } catch {
    readFailed = true;
  }
  if (!llmConfig || !isLlmConfigured(llmConfig)) {
    return buildLocalFusion(
      req,
      sources,
      readFailed
        ? '读取大模型设置失败，已自动切换至本地融书引擎生成完整蓝图。'
        : '未检测到已配置的大模型 API Key/接口地址，已自动切换至本地融书引擎生成完整蓝图。',
    );
  }

  const localBaseline = buildLocalFusion(req, sources);
  const forbiddenTitleTerms = extractSourceTitleForbiddenTerms(sources.map((s) => s.title));
  const sourceFullNormTitles = sources
    .map((s) => normalizeBookTitle(s.title))
    .filter((t) => t.length > 0);
  const avoidTitleNorms = new Set<string>(sourceFullNormTitles);

  try {
    // 去名化送入 LLM：把原书名与拆书基因分离，避免模型顺手把原书名照搬进新书名
    const stripBookTitles = (raw: string): string =>
      raw.replace(/《[^》]+》/g, '该参考样本').trim();
    const sourceSummary =
      sources.length > 0
        ? sources
            .map(
              (s, idx) => {
                const digest = buildDirectoryDigest(s);
                return [
                  `参考样本#${idx + 1}（题材：${s.category}｜标签：${s.tags.join('、') || '无'}）｜核心钩子：${stripBookTitles(s.coreHook)}｜金手指：${stripBookTitles(s.goldenFingerPattern)}｜主角原型：${stripBookTitles(s.protagonistArchetype)}｜玩梗与节奏：${s.comedyAndMemeTechniques.map(stripBookTitles).join('；')}`,
                  digest
                    ? `参考样本#${idx + 1} 章节目录脉络（用来看懂这本书真正的核心卖点：力量体系、核心道具、主场景与升级路线；人名、地名、专有名词一律不许沿用）：${digest}`
                    : '',
                ]
                  .filter((line) => line.length > 0)
                  .join('\n');
              },
            )
            .join('\n')
        : '无外部拆书卡，按项目核心设定原创强化。';

    const sourceIndexByTitle = new Map<string, number>();
    sources.forEach((s, idx) => {
      sourceIndexByTitle.set(s.title, idx + 1);
    });
    const matrixText = (localBaseline.fusionMatrix ?? [])
      .map((row) => {
        const refIdx = sourceIndexByTitle.get(row.sourceTitle);
        const refLabel = refIdx ? `参考样本#${refIdx}` : '综合基因';
        return `- ${row.dimension}（权重 ${row.weight}%）：${refLabel} — ${stripBookTitles(row.extractedTrait)}`;
      })
      .join('\n');
    const chapterCount = localBaseline.goldenThreeChapters.length;
    const llmChapterLimit = Math.min(chapterCount, 12);
    const distinctVolumes = Array.from(
      new Set(
        localBaseline.goldenThreeChapters
          .map((ch) => ch.volumeName?.trim() ?? '')
          .filter((v) => v.length > 0),
      ),
    );
    const fullBookScaleNote =
      chapterCount > 12
        ? `【整书长篇体量规划】本书共规划 ${chapterCount} 章${distinctVolumes.length > 0 ? `（分卷：${distinctVolumes.slice(0, 8).join(' → ')}）` : ''}。请你把世界观上限、金手指多阶段成长线与开篇埋线按 ${chapterCount} 章长篇规模设计，并在 JSON 的 goldenThreeChapters 中深度精写前 ${llmChapterLimit} 章细纲（第 ${llmChapterLimit + 1}–${chapterCount} 章已按全书节奏架构自动排布）。`
        : '';

    const forbiddenBanner =
      forbiddenTitleTerms.length > 0
        ? `【书名防撞禁词黑名单（死命令）】新书名中绝对禁止出现任何参考书原名或以下专属特征词：${forbiddenTitleTerms.slice(0, 14).join('、')}。必须使用全新的职业/场景/意象壳子原创起名！`
        : '【书名原创铁律】必须原创 6 个高辨识度书名，绝不与全网已有热门小说重名或碰瓷。';

    const effectiveSourceDriven = Boolean(localBaseline.sourceDrivenOnly);

    const response = await callLlmChat(
      llmConfig,
      [
        {
          role: 'system',
          content:
            '你是番茄/起点全题材爆款融书策划与资深网文主编，擅长“拆书去名化”——只融合多本参考书的底层爽点机制与人设反差，重新起出 100% 原创、8–16 字、强画面感、零原书名泄漏的爆款书名与全新故事蓝图。严禁照搬参考书原书名中的任何专属词，严禁使用“A与B的XX变奏”等机械文艺拼接腔，严禁 6 条候选书名重复同一个核心词，只返回严格 JSON 对象。',
        },
        {
          role: 'user',
          content: [
            effectiveSourceDriven
              ? '创作基准：完全以本次勾选的拆书基因主导自由原创，彻底清空旧项目题材与人名记忆，严禁带入旧书设定。'
              : `参考项目名称：${req.projectTitle}\n核心梗概：${req.premise}`,
            `题材方向：${localBaseline.genreApplied === 'free-mix' ? '自由跨界混搭（不限题材边界）' : FUSION_GENRE_OPTIONS.find((o) => o.value === localBaseline.genreApplied)?.label ?? '随拆书内容自动识别'}`,
            `风格要求：${req.styles.length > 0 ? req.styles.join('、') : '不限风格，根据拆书内容自由发挥多样风格'}`,
            `融书权重：世界观=${req.weights.worldBuilding}%, 金手指=${req.weights.goldenFinger}%, 爽点节奏=${req.weights.pacingAndCoolPoints}%, 情绪/玩梗张力=${req.weights.comedyAndMemes}%`,
            `元素基因指定映射：\n${matrixText}`,
            `待融合拆书基因（已去原书名）：\n${sourceSummary}`,
            ...(fullBookScaleNote ? [fullBookScaleNote] : []),
            forbiddenBanner,
            // 不再给固定句式模板：模板会让每本书都起出同一批「让你……没让你……」「别人……我靠……」式书名，和所选拆书无关
            `书名生成硬要求：先定下本蓝图的 logline、金手指与世界规则，再从中提炼核心意象起 6 条原创书名；核心意象必须呼应参考样本章节目录体现的核心卖点（力量体系、核心道具、主场景），不得另起一套与参考书无关的题材。6 条句式结构各不相同，不套固定模板，同一种句式（如“让你……没让你……”“别人……我靠……”）最多 1 条；每条 8-16 字，彼此不得重复核心词，绝对不可包含黑名单禁词！`,
            `请返回严格 JSON 对象，字段：recommendedTitles(6条原创差异化数组:{title,angle,hookScore,reason}), logline(string), worldRule(string), goldenFinger(string), protagonistCard(string), dialogueStyleGuide(string[]), goldenThreeChapters(${llmChapterLimit}条:{chapterNo,title,hook,conflict,payoff,memeLine}), openingSample(约300-450字生动去AI味第一章开篇正文)。`,
          ].join('\n\n'),
        },
      ],
      // 中文 JSON 约 1.85 token/字：12 章细纲 + 开篇样章 + 设定要 7000 token 左右，旧的 3800 会截断 JSON 回退本地
      llmChapterLimit > 5 ? 8000 : 5000,
    );

    const parsed = extractJsonFromLlmResponse(response);
    if (!isRecord(parsed)) {
      return {
        ...localBaseline,
        warning: '大模型输出未符合结构化 JSON 格式，已自动回退至本地融书引擎结果。',
      };
    }

    const rawLlmTitles = parseLlmTitleIdeas(parsed.recommendedTitles) ?? [];
    const cleanLlmTitles = filterAndDiversifyTitles(rawLlmTitles, {
      avoidNormalized: avoidTitleNorms,
      forbiddenSourceTokens: forbiddenTitleTerms,
      sourceFullNormTitles,
      count: 6,
    });
    // 若 LLM 返回的某些书名仍夹带原书名特征词或彼此雷同而被剔除，从已校验通过的本地原创池补齐到 6 条
    let parsedTitles = cleanLlmTitles;
    if (parsedTitles.length < 6) {
      const mergedAvoid = new Set<string>([
        ...avoidTitleNorms,
        ...parsedTitles.map((t) => normalizeBookTitle(t.title)),
      ]);
      const backfill = filterAndDiversifyTitles(localBaseline.recommendedTitles, {
        avoidNormalized: mergedAvoid,
        forbiddenSourceTokens: forbiddenTitleTerms,
        sourceFullNormTitles,
        count: 6 - parsedTitles.length,
      });
      parsedTitles = [...parsedTitles, ...backfill];
    }
    if (parsedTitles.length === 0) {
      parsedTitles = localBaseline.recommendedTitles;
    }

    return {
      id: `fusion-llm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      mode: 'llm',
      genreApplied: localBaseline.genreApplied,
      sourceBookIds: localBaseline.sourceBookIds,
      stylesApplied: localBaseline.stylesApplied,
      sourceDrivenOnly: localBaseline.sourceDrivenOnly,
      ...(localBaseline.fullBookReference ? { fullBookReference: true } : {}),
      ...(localBaseline.referenceBookTitle
        ? { referenceBookTitle: localBaseline.referenceBookTitle }
        : {}),
      totalPlannedChapters: localBaseline.goldenThreeChapters.length,
      sourceBookTitles: localBaseline.sourceBookTitles,
      fusionMatrix: localBaseline.fusionMatrix,
      recommendedTitles: parsedTitles,
      logline:
        typeof parsed.logline === 'string' && parsed.logline.trim().length > 0
          ? parsed.logline.trim()
          : localBaseline.logline,
      worldRule:
        typeof parsed.worldRule === 'string' && parsed.worldRule.trim().length > 0
          ? parsed.worldRule.trim()
          : localBaseline.worldRule,
      goldenFinger:
        typeof parsed.goldenFinger === 'string' && parsed.goldenFinger.trim().length > 0
          ? parsed.goldenFinger.trim()
          : localBaseline.goldenFinger,
      protagonistCard:
        typeof parsed.protagonistCard === 'string' && parsed.protagonistCard.trim().length > 0
          ? parsed.protagonistCard.trim()
          : localBaseline.protagonistCard,
      dialogueStyleGuide: toStringArray(
        parsed.dialogueStyleGuide,
        localBaseline.dialogueStyleGuide,
      ),
      goldenThreeChapters: parseLlmChapterBeats(
        parsed.goldenThreeChapters,
        localBaseline.goldenThreeChapters,
      ),
      openingSample:
        typeof parsed.openingSample === 'string' && parsed.openingSample.trim().length >= 80
          ? parsed.openingSample.trim()
          : localBaseline.openingSample,
    };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : '大模型请求失败';
    return {
      ...localBaseline,
      warning: `大模型融书调用失败（${reason}），已自动回退至本地融书引擎。`,
    };
  }
}
