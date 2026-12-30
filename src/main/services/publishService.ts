import type {
  ChapterQualityGateResult,
  PublishApiConfig,
  PublishBatchResponse,
  PublishBundleExportRequest,
  PublishChapterRequest,
} from '../../shared/types';
import type { StorageService } from './storageService';
import type { FanqiePage } from './publish/fanqieSession';
import type { PublishContext } from './publish/publishContext';
import { checkChaptersQuality } from './publish/qualityGate';
import { testConnector } from './publish/connectorTest';
import { publishChapters } from './publish/batchPublish';
import { buildPublishBundle } from './publish/bundle';

export { chapterTextToHtml, cleanChapterForPublish } from '../../shared/textFormat';

export class PublishService {
  private readonly ctx: PublishContext;
  private fanqieBusy = false;

  public constructor(
    storage: StorageService,
    openFanqiePage: () => FanqiePage = () => {
      throw new Error('当前环境打不开番茄后台');
    },
  ) {
    this.ctx = { storage, openFanqiePage };
  }

  /** 番茄一次只开一个发布窗口：发一批要好几分钟，期间再点会打断正在发的 */
  private async oneFanqieAtATime<T>(isFanqie: boolean, task: () => Promise<T>): Promise<T> {
    if (!isFanqie) return task();
    if (this.fanqieBusy) throw new Error('番茄正在发布中，请等这一批发完');
    this.fanqieBusy = true;
    try {
      return await task();
    } finally {
      this.fanqieBusy = false;
    }
  }

  public async checkChaptersQuality(
    chapterIds: readonly string[],
  ): Promise<ChapterQualityGateResult[]> {
    return checkChaptersQuality(this.ctx, chapterIds);
  }

  public async testConnector(
    config: PublishApiConfig,
  ): Promise<{ latencyMs: number; target: string; detail: string }> {
    return this.oneFanqieAtATime(config.activeConnector === 'fanqie', () =>
      testConnector(config, this.ctx.openFanqiePage),
    );
  }

  public async publishChapters(req: PublishChapterRequest): Promise<PublishBatchResponse> {
    return this.oneFanqieAtATime(req.connector === 'fanqie', () => publishChapters(this.ctx, req));
  }

  public async buildPublishBundle(
    req: PublishBundleExportRequest,
  ): Promise<{ defaultFileName: string; extension: 'txt' | 'json'; content: string; count: number }> {
    return buildPublishBundle(this.ctx, req);
  }
}
