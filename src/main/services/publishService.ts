import type {
  ChapterQualityGateResult,
  PublishApiConfig,
  PublishBatchResponse,
  PublishBundleExportRequest,
  PublishChapterRequest,
} from '../../shared/types';
import type { DeAiService } from './deAiService';
import type { StorageService } from './storageService';
import type { PublishContext } from './publish/publishContext';
import { checkChaptersQuality } from './publish/qualityGate';
import { testConnector } from './publish/connectorTest';
import { publishChapters } from './publish/batchPublish';
import { buildPublishBundle } from './publish/bundle';

export { chapterTextToHtml, cleanChapterForPublish } from '../../shared/textFormat';

export class PublishService {
  private readonly ctx: PublishContext;

  public constructor(storage: StorageService, deAi: DeAiService) {
    this.ctx = { storage, deAi };
  }

  public async checkChaptersQuality(
    chapterIds: readonly string[],
  ): Promise<ChapterQualityGateResult[]> {
    return checkChaptersQuality(this.ctx, chapterIds);
  }

  public async testConnector(
    config: PublishApiConfig,
  ): Promise<{ latencyMs: number; target: string; detail: string }> {
    return testConnector(config);
  }

  public async publishChapters(req: PublishChapterRequest): Promise<PublishBatchResponse> {
    return publishChapters(this.ctx, req);
  }

  public async buildPublishBundle(
    req: PublishBundleExportRequest,
  ): Promise<{ defaultFileName: string; extension: 'txt' | 'json'; content: string; count: number }> {
    return buildPublishBundle(this.ctx, req);
  }
}
