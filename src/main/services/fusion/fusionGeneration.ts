import type {
  DeconstructedBook,
  FusionBlueprint,
  FusionRequest,
  LlmConfig,
} from '../../../shared/types';
import { FUSION_GENRE_OPTIONS } from '../../../shared/constants';
import { callLlmChat, extractJsonFromLlmResponse, requireLlm } from '../llmClient';
import { buildLocalFusion, parseLlmChapterBeats } from './localFusion';
import { buildPlotTitles } from './titleIdeas';
import { extractSourceTitleForbiddenTerms } from './titleTokens';
import { SHORT_BOOK_TITLE_RULES } from '../../../shared/bookTitle';
import { isRecord, toStringArray } from './utils';
import { buildWriterSkillBlock } from '../writer/skillBlock';
import { buildMasterCraftBlock } from '../writer/masterCraftPack';
import { deriveStylesFromBlueprint } from '../storage/blueprintDna';
import { CHAPTER_TITLE_RULES, formatChapterTitle } from '../../../shared/chapterTitle';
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
  const llmConfig = await getLlmConfig();
  requireLlm(llmConfig);

  // 只当骨架用：权重矩阵、章数和分卷；故事设定和细纲由 AI 写，写不出就报错，不拿这份顶替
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
            buildMasterCraftBlock('fusion', 1, deriveStylesFromBlueprint(localBaseline)),
            effectiveSourceDriven
              ? '创作基准：完全以本次勾选的拆书基因主导自由原创，彻底清空旧项目题材与人名记忆，严禁带入旧书设定。'
              : `参考项目名称：${req.projectTitle}\n核心梗概：${req.premise}`,
            `题材方向：${localBaseline.genreApplied === 'free-mix' ? '自由跨界混搭（不限题材边界）' : FUSION_GENRE_OPTIONS.find((o) => o.value === localBaseline.genreApplied)?.label ?? '随拆书内容自动识别'}`,
            `风格要求：${req.styles.length > 0 ? req.styles.join('、') : '不限风格，根据拆书内容自由发挥多样风格'}`,
            `融书开篇权重（作用于蓝图与前 15 章基调；若规划长篇，中后期世界观与势力博弈须随卷升维、金手指须引入代价与反制防通胀）：世界观=${req.weights.worldBuilding}%, 金手指=${req.weights.goldenFinger}%, 爽点节奏=${req.weights.pacingAndCoolPoints}%, 风格与对话密度=${req.weights.comedyAndMemes}%`,
            `元素基因指定映射：\n${matrixText}`,
            `待融合拆书基因（已去原书名）：\n${sourceSummary}`,
            ...(fullBookScaleNote ? [fullBookScaleNote] : []),
            forbiddenBanner,
            `goldenThreeChapters 每章 title 只写 4–10 个纯汉字正文标题（严禁问号、感叹号、逗号等任何标点、口水反问与儿戏碎片）。以下长度仅限章名，与书名无关。${CHAPTER_TITLE_RULES}`,
            SHORT_BOOK_TITLE_RULES,
            `请按顺序返回 JSON 字段：logline(string), worldRule(string), goldenFinger(string), protagonistCard(string), dialogueStyleGuide(string[]), goldenThreeChapters(${llmChapterLimit}条:{chapterNo,title,hook,conflict,payoff,memeLine}), openingSample(约300-450字原创开篇，会被当作全书文风样板：前3句用具体人物动作或对话直入现场，可直切危机或先给100-200字暖意再急转引爆变故，靠对话和动作推进，一个名词最多一个修饰词，不用天气光线气味开场，不写“眼底掠过一丝”“淡淡开口”这类套话), recommendedTitles(4-6条对象数组，每条含 {title, angle, hook}：title 为 4–6 字黄金档可打造国漫/动画/周边的有营养品牌书名，不带标点与书名号，严禁裸2字零件词和批量XX录/图/印套壳；angle 为「身份反差|高概念冲突|史诗画面|图腾器物」；hook 用 15–35 字写清它传达的主角命运、核心矛盾或国漫视觉画面，严禁营销空话)。`,
          ].join('\n\n'),
        },
      ];
    // 中文 JSON 约 1.85 token/字：12 章细纲 + 开篇样章 + 设定要 7000 token 左右，旧的 3800 会截断 JSON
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
      throw new Error('AI 返回的蓝图看不懂');
    }

    const protagonistCard =
      typeof parsed.protagonistCard === 'string' ? parsed.protagonistCard.trim() : '';

    const blueprint: FusionBlueprint = {
      id: `fusion-llm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      mode: 'llm',
      genreApplied: localBaseline.genreApplied,
      sourceBookIds: localBaseline.sourceBookIds,
      stylesApplied: localBaseline.stylesApplied,
      weightsApplied: localBaseline.weightsApplied,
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
          : '',
      worldRule:
        typeof parsed.worldRule === 'string' && parsed.worldRule.trim().length > 0
          ? parsed.worldRule.trim()
          : '',
      goldenFinger:
        typeof parsed.goldenFinger === 'string' && parsed.goldenFinger.trim().length > 0
          ? parsed.goldenFinger.trim()
          : '',
      protagonistCard,
      dialogueStyleGuide: toStringArray(parsed.dialogueStyleGuide, []),
      goldenThreeChapters: parseLlmChapterBeats(
        parsed.goldenThreeChapters,
        localBaseline.goldenThreeChapters,
      ).map((beat) => ({ ...beat, title: formatChapterTitle(beat.chapterNo, beat.title) })),
      // 样章会被存成整本书的文风样板：AI 没给或太短就留空，绝不塞入带环境开场的本地模板样章
      openingSample:
        typeof parsed.openingSample === 'string' && parsed.openingSample.trim().length >= 80
          ? parsed.openingSample.trim()
          : '',
      ...(leaked.length > 0
        ? { warning: `细纲里还有和参考书目录相同的说法：${leaked.slice(0, 8).join('、')}。开写前请先改掉，免得发布时被判为套用。` }
        : {}),
    };
    // 模型未提供的字段可能含本地模板，不能作为这本新书起名的依据。
    const story = {
      logline: typeof parsed.logline === 'string' ? parsed.logline : '',
      worldRule: typeof parsed.worldRule === 'string' ? parsed.worldRule : '',
      goldenFinger: typeof parsed.goldenFinger === 'string' ? parsed.goldenFinger : '',
      protagonistCard,
      goldenThreeChapters: Array.isArray(parsed.goldenThreeChapters)
        ? parsed.goldenThreeChapters.filter(isRecord).slice(0, 3).map((ch, i) => ({
            chapterNo: i + 1, title: typeof ch.title === 'string' ? ch.title : '',
            hook: typeof ch.hook === 'string' ? ch.hook : '', conflict: typeof ch.conflict === 'string' ? ch.conflict : '',
            payoff: typeof ch.payoff === 'string' ? ch.payoff : '', memeLine: '',
          })) : [],
    };
    // 故事主线、世界规则、金手指、主角人设缺一样，蓝图里就会混进套路模板，整份不采用
    if (
      !story.logline.trim() ||
      !story.goldenFinger.trim() ||
      !story.worldRule.trim() ||
      !protagonistCard ||
      !story.goldenThreeChapters.length
    ) {
      throw new Error('AI 返回的蓝图缺故事主线、世界规则、金手指、主角人设或细纲');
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
    throw new Error(`${reason}。蓝图没有生成，可以再点一次`);
  }
}
