import { SHORT_BOOK_TITLE_RULES } from '../../../shared/bookTitle';
import type {
  DeconstructedBook,
  DeconstructRequest,
  FusionBlueprint,
  FusionRequest,
  LlmConfig,
  TitleIdea,
} from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, isLlmConfigured } from '../llmClient';
import { preferFastCliJsonConfig } from '../writer/deps';
import type { TitlePlot } from './titleGenreCandidates';
import { buildPlotTitles } from './titleIdeas';
import { deconstructBookFlow } from './bookDeconstruction';
import { generateFusionFlow } from './fusionGeneration';

export interface ReplacementCandidatesInput {
  readonly premise: string;
  readonly blueprint?: FusionBlueprint;
  readonly styles: readonly string[];
  readonly sources: readonly DeconstructedBook[];
  readonly avoidTitles: readonly string[];
  readonly salt?: number;
  readonly count?: number;
}

export class FusionService {
  private readonly getLlmConfig: () => Promise<LlmConfig>;

  public constructor(getLlmConfig: () => Promise<LlmConfig>) {
    this.getLlmConfig = getLlmConfig;
  }

  private resolvePlot(opts: ReplacementCandidatesInput): TitlePlot {
    if (opts.blueprint?.titleBasis) {
      return { ...opts.blueprint.titleBasis, protagonistCard: opts.blueprint.protagonistCard };
    }
    return (
      opts.blueprint ?? {
        logline: opts.premise || opts.sources.map((s) => s.coreHook).join('。'),
        goldenFinger: opts.premise ? '' : opts.sources.map((s) => s.goldenFingerPattern).join('。'),
        worldRule: '',
        goldenThreeChapters: [],
      }
    );
  }

  public generateReplacementCandidates(opts: ReplacementCandidatesInput): TitleIdea[] {
    const plot = this.resolvePlot(opts);
    return buildPlotTitles(plot, {
      sources: [...(opts.blueprint?.sourceBookTitles ?? []), ...opts.sources.map((s) => s.title)],
      avoid: opts.avoidTitles,
      count: opts.count ?? 6,
    });
  }

  /** 换短名时优先调 AI 按 IP/国漫/动画/周边标准重拟，再过剧情锚点与防泄漏校验；未接 AI 时返回 null 回退离线候选 */
  public async generateAiReplacementCandidates(
    opts: ReplacementCandidatesInput,
  ): Promise<TitleIdea[] | null> {
    const llmConfig = await this.getLlmConfig().catch(() => null);
    if (!llmConfig || !isLlmConfigured(llmConfig)) return null;
    const plot = this.resolvePlot(opts);
    if (!plot.logline.trim() && !plot.worldRule.trim() && !plot.goldenFinger.trim()) return null;
    const avoidText = opts.avoidTitles
      .map((t) => t.replace(/^《|》$/g, '').trim())
      .filter(Boolean)
      .slice(0, 20)
      .join('、');
    try {
      const raw = await callLlmChat(
        { ...preferFastCliJsonConfig(llmConfig), cliEffort: 'low' },
        [
          {
            role: 'system',
            content:
              '你是顶级国漫与网文大 IP 品牌命名总监。严格只输出 JSON：{"candidates":[{"title":"书名","angle":"身份反差|高概念冲突|史诗画面|图腾器物","hook":"15-35字说明主角命运/核心冲突或国漫海报画面"}]}，不要任何解释。',
          },
          {
            role: 'user',
            content: [
              SHORT_BOOK_TITLE_RULES,
              `故事主线：${plot.logline.slice(0, 600)}`,
              plot.worldRule ? `世界规则：${plot.worldRule.slice(0, 500)}` : '',
              plot.goldenFinger ? `核心能力：${plot.goldenFinger.slice(0, 500)}` : '',
              opts.blueprint?.protagonistCard
                ? `主角人设：${opts.blueprint.protagonistCard.slice(0, 300)}`
                : '',
              opts.styles.length > 0 ? `作品风格：${opts.styles.join('、')}` : '',
              avoidText ? `【必须避开的已有或撞名书名】：${avoidText}` : '',
              '请围绕故事里已出现的核心意象、主角宿命与世界冲突，构思 6 个真正“有营养”、能做国漫番剧和手办周边的 4–6 字品牌书名（禁止裸2字零件词、禁止批量套壳XX录/图/印，每条附带具体画面/冲突说明 hook）。',
            ]
              .filter(Boolean)
              .join('\n\n'),
          },
        ],
        600,
      );
      const parsed = extractJsonFromLlmResponse(raw);
      const built = buildPlotTitles(plot, {
        sources: [...(opts.blueprint?.sourceBookTitles ?? []), ...opts.sources.map((s) => s.title)],
        avoid: opts.avoidTitles,
        proposals: parsed,
        count: opts.count ?? 6,
      });
      return built.length > 0 ? built : null;
    } catch {
      return null;
    }
  }

  public async deconstructBook(req: DeconstructRequest): Promise<DeconstructedBook> {
    return deconstructBookFlow(() => this.getLlmConfig(), req);
  }

  public async generateFusion(
    req: FusionRequest,
    sources: DeconstructedBook[],
  ): Promise<FusionBlueprint> {
    return generateFusionFlow(() => this.getLlmConfig(), req, sources);
  }
}
