import type {
  DeconstructedBook,
  DeconstructRequest,
  FusionBlueprint,
  FusionRequest,
  LlmConfig,
  TitleGenerateRequest,
  TitleIdea,
} from '../../../shared/types';
import { extractDynamicTitleContext } from './titleContext';
import { buildDynamicTitlesFromContext } from './titleIdeas';
import { generateTitlesFlow } from './titleGeneration';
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
    return generateTitlesFlow(() => this.getLlmConfig(), req);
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
