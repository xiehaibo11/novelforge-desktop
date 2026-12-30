import type {
  DeconstructedBook,
  FusionBlueprint,
  FusionRequest,
  LlmConfig,
} from '../../../shared/types';
import { FUSION_GENRE_OPTIONS } from '../../../shared/constants';
import { callLlmChat, extractJsonFromLlmResponse, isLlmConfigured } from '../llmClient';
import { buildLocalFusion, parseLlmChapterBeats } from './localFusion';
import { buildPlotTitles } from './titleIdeas';
import { extractSourceTitleForbiddenTerms } from './titleTokens';
import { SHORT_BOOK_TITLE_RULES } from '../../../shared/bookTitle';
import { isRecord, toStringArray } from './utils';
import { buildWriterSkillBlock } from '../writer/skillBlock';
import { deriveStylesFromBlueprint } from '../storage/blueprintDna';
import { CHAPTER_TITLE_RULES } from '../../../shared/chapterTitle';
import { buildLeakFixNote, findLeakedSourceTerms } from './sourceTerms';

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
                    ? `参考样本#${idx + 1} 章节目录脉络（用来看懂这本书真正的核心卖点：力量体系、核心道具、主场景与升级路线；人名、地名、专有名词一律不许沿用，也不许照着目录的先后顺序排场面）：${digest}`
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
        ? `【书名防撞禁词黑名单（死命令）】新书名中绝对禁止出现任何参考书原名或以下专属特征词：${forbiddenTitleTerms.slice(0, 14).join('、')}。`
        : '【书名原创铁律】避开已有作品的书名和专有名词。';

    const effectiveSourceDriven = Boolean(localBaseline.sourceDrivenOnly);

    const messages: Parameters<typeof callLlmChat>[1] = [
        {
          role: 'system',
          content:
            '你是中文网文主编，提取参考作品的叙事方法，先完成原创故事，再从新故事里取简洁、好记的书名。只返回严格 JSON 对象。',
        },
        {
          role: 'user',
          content: [
            buildWriterSkillBlock({ styles: deriveStylesFromBlueprint(localBaseline) }, 'outline', 1),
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
            `goldenThreeChapters 每章 title 只写正文标题。以下长度仅限章名，与书名无关。${CHAPTER_TITLE_RULES}`,
            SHORT_BOOK_TITLE_RULES,
            `请按顺序返回 JSON 字段：logline(string), worldRule(string), goldenFinger(string), protagonistCard(string), dialogueStyleGuide(string[]), goldenThreeChapters(${llmChapterLimit}条:{chapterNo,title,hook,conflict,payoff,memeLine}), openingSample(约300-450字原创开篇), recommendedTitles(短书名字符串数组，无需打分、宣传语或解释)。`,
          ].join('\n\n'),
        },
      ];
    // 中文 JSON 约 1.85 token/字：12 章细纲 + 开篇样章 + 设定要 7000 token 左右，旧的 3800 会截断 JSON 回退本地
    const maxTokens = llmChapterLimit > 5 ? 8000 : 5000;
    const response = await callLlmChat(llmConfig, messages, maxTokens);

    let parsed = extractJsonFromLlmResponse(response);
    let leaked = isRecord(parsed) ? findLeakedSourceTerms(JSON.stringify(parsed), sources) : [];
    if (leaked.length > 0) {
      // 照搬了参考书的名字或场面：点名让模型重写一次；重写失败就保留原稿并提醒作者
      const fixed = await callLlmChat(
        llmConfig,
        [...messages, { role: 'assistant', content: response }, { role: 'user', content: buildLeakFixNote(leaked) }],
        maxTokens,
      ).then(extractJsonFromLlmResponse).catch(() => null);
      const stillLeaked = isRecord(fixed) ? findLeakedSourceTerms(JSON.stringify(fixed), sources) : leaked;
      if (isRecord(fixed) && stillLeaked.length < leaked.length) {
        parsed = fixed;
        leaked = stillLeaked;
      }
    }
    if (!isRecord(parsed)) {
      return {
        ...localBaseline,
        warning: '大模型输出未符合结构化 JSON 格式，已自动回退至本地融书引擎结果。',
      };
    }

    const blueprint: FusionBlueprint = {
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
      recommendedTitles: [],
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
      ...(leaked.length > 0
        ? { warning: `细纲里还有和参考书目录相同的说法：${leaked.slice(0, 8).join('、')}。开写前请先改掉，免得发布时被判为套用。` }
        : {}),
    };
    // 模型未提供的字段可能含本地模板，不能作为这本新书起名的依据。
    const story = {
      logline: typeof parsed.logline === 'string' ? parsed.logline : '',
      worldRule: typeof parsed.worldRule === 'string' ? parsed.worldRule : '',
      goldenFinger: typeof parsed.goldenFinger === 'string' ? parsed.goldenFinger : '',
      goldenThreeChapters: Array.isArray(parsed.goldenThreeChapters)
        ? parsed.goldenThreeChapters.filter(isRecord).slice(0, 3).map((ch, i) => ({
            chapterNo: i + 1, title: typeof ch.title === 'string' ? ch.title : '',
            hook: typeof ch.hook === 'string' ? ch.hook : '', conflict: typeof ch.conflict === 'string' ? ch.conflict : '',
            payoff: typeof ch.payoff === 'string' ? ch.payoff : '', memeLine: '',
          })) : [],
    };
    if (!story.logline.trim() && !story.goldenFinger.trim() && !story.worldRule.trim() && !story.goldenThreeChapters.length) {
      return { ...localBaseline, warning: '未返回故事设定，已改用本地蓝图及其书名。' };
    }
    const complete = story.logline.trim() && story.worldRule.trim() && story.goldenFinger.trim() &&
      story.goldenThreeChapters.length === 3 &&
      story.goldenThreeChapters.every((ch) => ch.title.trim() && ch.hook.trim() && ch.conflict.trim() && ch.payoff.trim());
    return {
      ...blueprint,
      ...(!complete ? { titleBasis: story } : {}),
      recommendedTitles: buildPlotTitles(story, { sources: blueprint.sourceBookTitles, proposals: parsed.recommendedTitles }),
    };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : '大模型请求失败';
    return {
      ...localBaseline,
      warning: `大模型融书调用失败（${reason}），已自动回退至本地融书引擎。`,
    };
  }
}
