import type {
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
import { extractChapterLedger } from './writer/chapterAudit';
import { generateChapterText } from './writer/chapterGenerate';
import { reviewChapter, reviseChapterByReview } from './writer/chapterRevise';
import type { WriterDeps } from './writer/deps';
import { generateNextChapterOutline } from './writer/nextOutline';
import { planChapterSceneBeats } from './writer/sceneBeatPlan';
export { DEFAULT_CHAPTER_TARGET_WORDS, DEFAULT_CONTINUE_TARGET_WORDS } from './writer/constants';

export class WriterService {
  private readonly getLlmConfig: () => Promise<LlmConfig>;
  private stopper = new AbortController();

  public constructor(getLlmConfig: () => Promise<LlmConfig>) {
    this.getLlmConfig = getLlmConfig;
  }

  private deps(bookChapters?: readonly ChapterItem[]): WriterDeps {
    return { getLlmConfig: this.getLlmConfig, signal: this.stopper.signal, bookChapters };
  }

  /** 停下正在跑的写作、规划和记账；之后新发起的不受影响 */
  public stopWriting(): void {
    this.stopper.abort();
    this.stopper = new AbortController();
  }

  public async planChapterSceneBeats(
    req: PlanSceneBeatsRequest,
    bookChapters?: readonly ChapterItem[],
  ): Promise<PlanSceneBeatsResponse> {
    return planChapterSceneBeats(this.deps(bookChapters), req);
  }

  public async reviewChapter(
    req: ChapterReviewRequest,
    bookChapters?: readonly ChapterItem[],
  ): Promise<ChapterReviewReport> {
    return reviewChapter(this.deps(bookChapters), req);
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
    bookChapters?: readonly ChapterItem[],
  ): Promise<ChapterGenerateResponse> {
    // 拆分场和写正文共用同一个停止信号，中途点停止两步都会停
    const deps = this.deps(bookChapters);
    return generateChapterText(
      { ...deps, planSceneBeats: (r) => planChapterSceneBeats(deps, r) },
      req,
      onProgress,
    );
  }

  public async generateNextChapterOutline(
    req: NextChapterOutlineRequest,
    bookChapters?: readonly ChapterItem[],
  ): Promise<NextChapterOutlineResponse> {
    return generateNextChapterOutline(this.deps(bookChapters), req);
  }
}
