import type {
  DeconstructedBook,
  DeconstructRequest,
  FusionBlueprint,
  FusionRequest,
  LlmConfig,
  TitleIdea,
} from '../../../shared/types';
import type { TitlePlot } from './titleGenreCandidates';
import { buildPlotTitles } from './titleIdeas';
import { deconstructBookFlow } from './bookDeconstruction';
import { generateFusionFlow } from './fusionGeneration';

export class FusionService {
  private readonly getLlmConfig: () => Promise<LlmConfig>;

  public constructor(getLlmConfig: () => Promise<LlmConfig>) {
    this.getLlmConfig = getLlmConfig;
  }

  public generateReplacementCandidates(
    opts: {
      premise: string;
      blueprint?: FusionBlueprint;
      styles: readonly string[];
      sources: readonly DeconstructedBook[];
      avoidTitles: readonly string[];
      salt?: number;
      count?: number;
    },
  ): TitleIdea[] {
    const plot: TitlePlot = opts.blueprint?.titleBasis ?? opts.blueprint ?? {
      logline: opts.premise || opts.sources.map((s) => s.coreHook).join('。'),
      goldenFinger: opts.premise ? '' : opts.sources.map((s) => s.goldenFingerPattern).join('。'),
      worldRule: '', goldenThreeChapters: [],
    };
    return buildPlotTitles(plot, {
      sources: [...(opts.blueprint?.sourceBookTitles ?? []), ...opts.sources.map((s) => s.title)],
      avoid: opts.avoidTitles, count: opts.count ?? 6,
    });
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
