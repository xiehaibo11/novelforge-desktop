import type {
  ComfyUiConfig,
  ComfyUiHealthStatus,
  DramaComposeRequest,
  DramaEpisode,
  DramaOneClickRequest,
  DramaRenderShotRequest,
  DramaStoryboardRequest,
  LlmConfig,
  VideoPipelineProgressEvent,
} from '../../shared/types';
import { ComfyUiClient } from './comfyUiClient';
import type { HtmlToPngRenderer, VideoDramaContext } from './videoDrama/context';
import {
  cancelActiveComfyJob,
  checkComfyHealth,
  createStoryboard,
  detectLocalComfyInstall,
  getVideoStudioRootDir,
} from './videoDrama/studioOps';
import { renderSingleShot } from './videoDrama/shotRender';
import { composeEpisode } from './videoDrama/composeEpisode';
import { runOneClickWorkflow } from './videoDrama/oneClick';
import type { StorageService } from './storageService';

export type { HtmlToPngRenderer } from './videoDrama/context';

export class VideoDramaService {
  private readonly ctx: VideoDramaContext;

  public constructor(opts: {
    readonly storage: StorageService;
    readonly getLlmConfig: () => Promise<LlmConfig>;
    readonly comfyClient?: ComfyUiClient;
    readonly htmlToPng?: HtmlToPngRenderer;
  }) {
    this.ctx = {
      storage: opts.storage,
      getLlmConfig: opts.getLlmConfig,
      comfyClient: opts.comfyClient ?? new ComfyUiClient(),
      htmlToPng: opts.htmlToPng,
      activeJob: { controller: null },
    };
  }

  public getVideoStudioRootDir(): string {
    return getVideoStudioRootDir(this.ctx);
  }

  public async detectLocalComfyInstall(): Promise<string | undefined> {
    return detectLocalComfyInstall();
  }

  public async checkHealth(overrideConfig?: ComfyUiConfig): Promise<ComfyUiHealthStatus> {
    return checkComfyHealth(this.ctx, overrideConfig);
  }

  public async cancelActiveJob(): Promise<{ cancelled: boolean }> {
    return cancelActiveComfyJob(this.ctx);
  }

  public async createStoryboard(req: DramaStoryboardRequest): Promise<DramaEpisode> {
    return createStoryboard(this.ctx, req);
  }

  public async renderSingleShot(
    req: DramaRenderShotRequest,
    onProgress?: (event: VideoPipelineProgressEvent) => void,
  ): Promise<DramaEpisode> {
    return renderSingleShot(this.ctx, req, onProgress);
  }

  public async composeEpisode(
    req: DramaComposeRequest,
    onProgress?: (event: VideoPipelineProgressEvent) => void,
    externalSignal?: AbortSignal,
    projectId?: string,
  ): Promise<DramaEpisode> {
    return composeEpisode(this.ctx, req, onProgress, externalSignal, projectId);
  }

  /**
   * 端到端「一键生成短剧全流程」：
   * 1. AI/本地剧本拆镜 -> 2. 逐镜调用 ComfyUI 工作流（或本地预览引擎）出图/出视频 -> 3. 配音+字幕+FFmpeg 合成 MP4 成片。
   */
  public async runOneClickWorkflow(
    req: DramaOneClickRequest,
    onProgress?: (event: VideoPipelineProgressEvent) => void,
  ): Promise<DramaEpisode> {
    return runOneClickWorkflow(this.ctx, req, onProgress);
  }
}
