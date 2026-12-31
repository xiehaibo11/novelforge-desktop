import type { LlmConfig } from '../../../shared/types';
import type { ComfyUiClient } from '../comfyUiClient';
import type { StorageService } from '../storageService';

export type HtmlToPngRenderer = (opts: {
  readonly html: string;
  readonly width: number;
  readonly height: number;
  readonly transparent?: boolean;
}) => Promise<Uint8Array>;

/** 视频短剧服务的共享依赖；activeJob 持有当前可取消任务的 AbortController。 */
export interface VideoDramaContext {
  readonly storage: StorageService;
  readonly getLlmConfig: () => Promise<LlmConfig>;
  readonly comfyClient: ComfyUiClient;
  readonly htmlToPng?: HtmlToPngRenderer;
  readonly activeJob: { controller: AbortController | null };
}
