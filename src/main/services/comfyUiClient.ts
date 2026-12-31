import { getPlatform } from '../platform';
import * as path from '../platform/path';
import type { ComfyUiConfig, ComfyUiHealthStatus } from '../../shared/types';
import { hostFetch } from './httpFetch';
import type { ComfyPromptGraph } from '../../shared/comfyuiPresets';
import {
  buildComfyAuthHeaders,
  isRecord,
  normalizeComfyServerUrl,
  runWithTimeout,
} from './videoDrama/comfyHttp';
import type { FetchLike } from './videoDrama/comfyHttp';
import type { ComfyUiRunResult } from './videoDrama/comfyOutputs';
import { probeComfyHealth } from './videoDrama/comfyHealth';
import { executeComfyWorkflow, interruptComfy } from './videoDrama/comfyWorkflow';

export type { FetchLike } from './videoDrama/comfyHttp';
export { buildComfyAuthHeaders, normalizeComfyServerUrl } from './videoDrama/comfyHttp';
export type { ComfyUiMediaOutput, ComfyUiRunResult } from './videoDrama/comfyOutputs';

const UPLOAD_TIMEOUT_MS = 60_000;

export class ComfyUiClient {
  private readonly fetchImpl: FetchLike;
  private readonly pollIntervalMs: number;

  public constructor(opts?: { fetchImpl?: FetchLike; pollIntervalMs?: number }) {
    this.fetchImpl = opts?.fetchImpl ?? hostFetch;
    this.pollIntervalMs = opts?.pollIntervalMs ?? 1200;
  }

  public async probeHealth(
    config: ComfyUiConfig,
    localCapabilities: {
      ffmpegAvailable: boolean;
      ttsAvailable: boolean;
      localInstallPath?: string;
    },
  ): Promise<ComfyUiHealthStatus> {
    return probeComfyHealth(this.fetchImpl, config, localCapabilities);
  }

  public async uploadImage(
    config: ComfyUiConfig,
    localImagePath: string,
    targetFilename?: string,
    signal?: AbortSignal,
  ): Promise<string> {
    const serverUrl = normalizeComfyServerUrl(config.serverUrl);
    const headers = buildComfyAuthHeaders(config);
    const bytes = await getPlatform().fs.readBytes(localImagePath);
    const name = targetFilename || path.basename(localImagePath);
    const form = new FormData();
    // 宿主读出来的字节不会落在共享内存上，类型上要说明这一点 Blob 才收
    form.append('image', new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/png' }), name);
    form.append('overwrite', 'true');

    return runWithTimeout(UPLOAD_TIMEOUT_MS, signal, async (reqSignal) => {
      const res = await this.fetchImpl(`${serverUrl}/upload/image`, {
        method: 'POST',
        headers,
        body: form,
        signal: reqSignal,
      });
      if (!res.ok) {
        throw new Error(`上传首帧参考图到 ComfyUI 失败（HTTP ${res.status}）`);
      }
      const payload = (await res.json()) as unknown;
      if (isRecord(payload) && typeof payload.name === 'string' && payload.name.trim()) {
        return payload.name.trim();
      }
      return name;
    });
  }

  public async interrupt(config: ComfyUiConfig): Promise<void> {
    return interruptComfy(this.fetchImpl, config);
  }

  public async executeWorkflow(opts: {
    readonly config: ComfyUiConfig;
    readonly graph: ComfyPromptGraph;
    readonly outputDir: string;
    readonly filePrefix: string;
    readonly signal?: AbortSignal;
    readonly onStatus?: (statusText: string) => void;
  }): Promise<ComfyUiRunResult> {
    return executeComfyWorkflow(this.fetchImpl, this.pollIntervalMs, opts);
  }
}
