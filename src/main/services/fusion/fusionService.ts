import type {
  DeconstructedBook,
  DeconstructRequest,
  FusionBlueprint,
  FusionRequest,
  LlmConfig,
  TitleGenerateRequest,
  TitleIdea,
} from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, isLlmConfigured } from '../llmClient';
import { buildLocalDeconstruction } from './localDeconstruction';
import { buildLocalFusion, parseLlmChapterBeats, parseLlmTitleIdeas } from './localFusion';
import { extractDynamicTitleContext } from './titleContext';
import { buildDynamicTitlesFromContext, buildLocalTitles } from './titleIdeas';
import { clamp, cleanBookName, isRecord, toStringArray } from './utils';

export class FusionService {
  private readonly getLlmConfig: () => Promise<LlmConfig>;

  public constructor(getLlmConfig: () => Promise<LlmConfig>) {
    this.getLlmConfig = getLlmConfig;
  }

  public generateReplacementCandidates(
    opts: {
      premise: string;
      styles: readonly string[];
      sources: readonly DeconstructedBook[];
      avoidTitles: readonly string[];
      salt?: number;
      count?: number;
    },
  ): TitleIdea[] {
    const keywords = Array.from(
      new Set(opts.sources.flatMap((s) => [s.category, ...s.tags])),
    );
    const ctx = extractDynamicTitleContext(
      opts.premise,
      keywords,
      opts.styles,
      opts.sources,
      opts.avoidTitles,
    );
    return buildDynamicTitlesFromContext(ctx, opts.count ?? 8, opts.salt ?? 1);
  }

  public async generateTitles(req: TitleGenerateRequest): Promise<TitleIdea[]> {
    const fallback = buildLocalTitles(req);
    if (!req.useLlm) {
      return fallback;
    }

    try {
      const llmConfig = await this.getLlmConfig();
      if (!isLlmConfigured(llmConfig)) {
        return fallback;
      }

      const count = clamp(req.count ?? 8, 4, 12);
      const response = await callLlmChat(
        llmConfig,
        [
          {
            role: 'system',
            content:
              '你是全题材中文网文爆款书名策划师，擅长根据任意题材与任意自由风格创作辨识度极高、全网不撞名的原创书名。严禁强行套用无关的程序员或单一固定模板。请只输出纯 JSON 数组，不要多余解释。',
          },
          {
            role: 'user',
            content: [
              `请根据以下创作设定，生成 ${count} 个极具辨识度、风格丰富且避免全网撞名的中文网文原创书名：`,
              `核心内容：${req.premise}`,
              `风格倾向：${req.styles.length > 0 ? req.styles.join('、') : '不限风格，按题材内容自由发挥多种气质'}`,
              `核心元素关键词：${req.keywords.length > 0 ? req.keywords.join('、') : '按核心内容自主提炼'}`,
              '返回 JSON 数组，每项包含字段：title（带书名号）, angle（风格/切入点）, hookScore（80-99整数）, reason（一句话推荐理由）。',
            ].join('\n'),
          },
        ],
        1200,
      );

      const parsed = parseLlmTitleIdeas(extractJsonFromLlmResponse(response));
      if (parsed && parsed.length > 0) {
        return parsed.slice(0, count);
      }
      return fallback;
    } catch {
      return fallback;
    }
  }

  public async deconstructBook(req: DeconstructRequest): Promise<DeconstructedBook> {
    const fallback = buildLocalDeconstruction(req);
    if (!req.useLlm) {
      return fallback;
    }

    try {
      const llmConfig = await this.getLlmConfig();
      if (!isLlmConfigured(llmConfig)) {
        return fallback;
      }

      const { book } = req;
      const response = await callLlmChat(
        llmConfig,
        [
          {
            role: 'system',
            content:
              '你是资深中文网文拆书分析师，擅长提炼爆款书的核心钩子、金手指模式、黄金三章节奏与搞笑玩梗技法。请严格返回单个 JSON 对象。',
          },
          {
            role: 'user',
            content: [
              `请拆解以下网文作品：`,
              `书名：${book.title}`,
              `作者：${book.author} | 分类：${book.category} | 标签：${book.tags.join('、')}`,
              `简介：${book.abstract}`,
              book.sampleText ? `正文节选：${book.sampleText.slice(0, 800)}` : '',
              '请返回 JSON 对象，字段包括：coreHook(string), goldenFingerPattern(string), pacingBeats(4条string数组), comedyAndMemeTechniques(3-4条string数组), protagonistArchetype(string), dialogueRatio(0-100整数), conflictDensity(0-100整数), tags(string数组)。',
            ]
              .filter((line) => line.length > 0)
              .join('\n'),
          },
        ],
        1400,
      );

      const parsed = extractJsonFromLlmResponse(response);
      if (!isRecord(parsed)) {
        return fallback;
      }

      const pacingBeats = toStringArray(parsed.pacingBeats, fallback.pacingBeats).slice(0, 4);
      while (pacingBeats.length < 4) {
        pacingBeats.push(fallback.pacingBeats[pacingBeats.length]);
      }

      return {
        ...fallback,
        coreHook:
          typeof parsed.coreHook === 'string' && parsed.coreHook.trim().length > 0
            ? parsed.coreHook.trim()
            : fallback.coreHook,
        goldenFingerPattern:
          typeof parsed.goldenFingerPattern === 'string' &&
          parsed.goldenFingerPattern.trim().length > 0
            ? parsed.goldenFingerPattern.trim()
            : fallback.goldenFingerPattern,
        pacingBeats,
        comedyAndMemeTechniques: toStringArray(
          parsed.comedyAndMemeTechniques,
          fallback.comedyAndMemeTechniques,
        ).slice(0, 5),
        protagonistArchetype:
          typeof parsed.protagonistArchetype === 'string' &&
          parsed.protagonistArchetype.trim().length > 0
            ? parsed.protagonistArchetype.trim()
            : fallback.protagonistArchetype,
        dialogueRatio:
          typeof parsed.dialogueRatio === 'number' && Number.isFinite(parsed.dialogueRatio)
            ? clamp(parsed.dialogueRatio, 10, 90)
            : fallback.dialogueRatio,
        conflictDensity:
          typeof parsed.conflictDensity === 'number' && Number.isFinite(parsed.conflictDensity)
            ? clamp(parsed.conflictDensity, 20, 98)
            : fallback.conflictDensity,
        tags: toStringArray(parsed.tags, fallback.tags).slice(0, 6),
        mode: 'llm',
        analyzedAt: new Date().toISOString(),
      };
    } catch {
      return fallback;
    }
  }

  public async generateFusion(
    req: FusionRequest,
    sources: DeconstructedBook[],
  ): Promise<FusionBlueprint> {
    if (!req.useLlm) {
      return buildLocalFusion(req, sources);
    }

    const llmConfig = await this.getLlmConfig();
    if (!isLlmConfigured(llmConfig)) {
      return buildLocalFusion(
        req,
        sources,
        '未检测到已配置的大模型 API Key/接口地址，已自动切换至本地融书引擎生成完整蓝图。',
      );
    }

    const localBaseline = buildLocalFusion(req, sources);
    try {
      const sourceSummary =
        sources.length > 0
          ? sources
              .map(
                (s, idx) =>
                  `${idx + 1}. ${s.title}（${s.category}）｜核心钩子：${s.coreHook}｜金手指：${s.goldenFingerPattern}｜玩梗：${s.comedyAndMemeTechniques.join('；')}`,
              )
              .join('\n')
          : '无外部拆书卡，按项目核心设定原创强化。';

      const matrixText = (localBaseline.fusionMatrix ?? [])
        .map((row) => `- ${row.dimension}（权重 ${row.weight}%）：优先参考《${cleanBookName(row.sourceTitle)}》— ${row.extractedTrait}`)
        .join('\n');
      const chapterCount = localBaseline.goldenThreeChapters.length;

      const response = await callLlmChat(
        llmConfig,
        [
          {
            role: 'system',
            content:
              '你是全题材爆款融书策划与资深网文主编，擅长将多本不同题材的热门拆书基因原创重组为全新故事蓝图与高度差异化的原创书名。严禁强行引入与拆书内容无关的程序员/固定模板，严禁与原参考书或全网已有小说重名，风格随用户要求自由开放，只返回严格 JSON 对象。',
          },
          {
            role: 'user',
            content: [
              req.sourceDrivenOnly
                ? '创作基准：完全以本次勾选的拆书内容为主导自由原创，不受旧项目固定题材限制。'
                : `参考项目名称：${req.projectTitle}\n核心梗概：${req.premise}`,
              `题材方向：${localBaseline.genreApplied === 'free-mix' ? '自由跨界混搭（不限题材边界）' : localBaseline.genreApplied ?? 'auto'}`,
              `风格要求：${req.styles.length > 0 ? req.styles.join('、') : '不限风格，根据拆书内容自由发挥多样风格'}`,
              `融书权重：世界观=${req.weights.worldBuilding}%, 金手指=${req.weights.goldenFinger}%, 爽点节奏=${req.weights.pacingAndCoolPoints}%, 情绪/玩梗张力=${req.weights.comedyAndMemes}%`,
              `元素基因指定映射：\n${matrixText}`,
              `待融合拆书基因：\n${sourceSummary}`,
              `请返回严格 JSON 对象，字段：recommendedTitles(6条原创差异化数组，绝不与原书及常见热门书重名:{title,angle,hookScore,reason}), logline(string), worldRule(string), goldenFinger(string), protagonistCard(string), dialogueStyleGuide(string[]), goldenThreeChapters(${chapterCount}条:{chapterNo,title,hook,conflict,payoff,memeLine}), openingSample(约300-450字生动去AI味第一章开篇正文)。`,
            ].join('\n\n'),
          },
        ],
        chapterCount > 3 ? 3600 : 2600,
      );

      const parsed = extractJsonFromLlmResponse(response);
      if (!isRecord(parsed)) {
        return {
          ...localBaseline,
          warning: '大模型输出未符合结构化 JSON 格式，已自动回退至本地融书引擎结果。',
        };
      }

      const parsedTitles = parseLlmTitleIdeas(parsed.recommendedTitles) ?? localBaseline.recommendedTitles;

      return {
        id: `fusion-llm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        mode: 'llm',
        genreApplied: localBaseline.genreApplied,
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
}
