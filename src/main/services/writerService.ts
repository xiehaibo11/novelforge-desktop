import type {
  ChapterAiSummary,
  ChapterGenerateRequest,
  ChapterGenerateResponse,
  ChapterItem,
  ChapterReviewReport,
  ChapterReviewRequest,
  ChapterReviseRequest,
  ChapterReviseResponse,
  ExtractLedgerRequest,
  ExtractLedgerResponse,
  LlmConfig,
  NextChapterOutlineRequest,
  NextChapterOutlineResponse,
  PlanSceneBeatsRequest,
  PlanSceneBeatsResponse,
  WriterProgressEvent,
} from '../../shared/types';
import type { DeAiService } from './deAiService';
import { extractChapterLedger, scanBookAiHealth } from './writer/chapterAudit';
import { generateChapterText } from './writer/chapterGenerate';
import { reviewChapter, reviseChapterByReview } from './writer/chapterRevise';
import type { WriterDeps } from './writer/deps';
import { generateNextChapterOutline } from './writer/nextOutline';
import { planChapterSceneBeats } from './writer/sceneBeatPlan';
export { DEFAULT_CHAPTER_TARGET_WORDS, DEFAULT_CONTINUE_TARGET_WORDS } from './writer/constants';

export class WriterService {
  private readonly getLlmConfig: () => Promise<LlmConfig>;
  private readonly deAi: DeAiService;

  public constructor(getLlmConfig: () => Promise<LlmConfig>, deAi: DeAiService) {
    this.getLlmConfig = getLlmConfig;
    this.deAi = deAi;
  }

  private deps(): WriterDeps {
    return { getLlmConfig: this.getLlmConfig, deAi: this.deAi };
  }

  public scanBookAiHealth(
    chapters: readonly ChapterItem[],
    customCliches?: readonly string[],
  ): ChapterAiSummary[] {
    return scanBookAiHealth(this.deps(), chapters, customCliches);
  }

  public async planChapterSceneBeats(
    req: PlanSceneBeatsRequest,
  ): Promise<PlanSceneBeatsResponse> {
    return planChapterSceneBeats(this.deps(), req);
  }

  public async reviewChapter(req: ChapterReviewRequest): Promise<ChapterReviewReport> {
    return reviewChapter(this.deps(), req);
  }

  public async reviseChapterByReview(req: ChapterReviseRequest): Promise<ChapterReviseResponse> {
    return reviseChapterByReview(this.deps(), req);
  }

  public async extractChapterLedger(req: ExtractLedgerRequest): Promise<ExtractLedgerResponse> {
    return extractChapterLedger(this.deps(), req);
  }

  public async generateChapterText(
    req: ChapterGenerateRequest,
    onProgress?: (event: WriterProgressEvent) => void,
  ): Promise<ChapterGenerateResponse> {
    return generateChapterText(
      { ...this.deps(), planSceneBeats: (r) => this.planChapterSceneBeats(r) },
      req,
      onProgress,
    );
  }

  public async generateNextChapterOutline(
    req: NextChapterOutlineRequest,
  ): Promise<NextChapterOutlineResponse> {
    return generateNextChapterOutline(this.deps(), req);
  }
}
