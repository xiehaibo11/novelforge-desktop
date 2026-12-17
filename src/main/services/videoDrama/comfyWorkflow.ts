import fs from 'node:fs/promises';
import path from 'node:path';
import type { ComfyUiConfig } from '../../../shared/types';
import type { ComfyPromptGraph } from '../../../shared/comfyuiPresets';
import { buildComfyAuthHeaders, fetchJsonWithTimeout, isRecord, normalizeComfyServerUrl, runWithTimeout, sleepWithAbort } from './comfyHttp';
import type { FetchLike } from './comfyHttp';
import type { ComfyUiRunResult } from './comfyOutputs';
import { formatNodeErrors, pickFirstOutputArtifact } from './comfyOutputs';

const VIEW_DOWNLOAD_TIMEOUT_MS = 120_000;

export async function interruptComfy(fetchImpl: FetchLike, config: ComfyUiConfig): Promise<void> {
  try {
    const serverUrl = normalizeComfyServerUrl(config.serverUrl);
    const headers = buildComfyAuthHeaders(config);
    await fetchJsonWithTimeout(
      `${serverUrl}/interrupt`,
      { method: 'POST', headers },
      3000,
      fetchImpl,
    );
  } catch {
    // Best-effort interrupt
  }
}

export async function executeComfyWorkflow(
  fetchImpl: FetchLike,
  pollIntervalMs: number,
  opts: {
    readonly config: ComfyUiConfig;
    readonly graph: ComfyPromptGraph;
    readonly outputDir: string;
    readonly filePrefix: string;
    readonly signal?: AbortSignal;
    readonly onStatus?: (statusText: string) => void;
  },
): Promise<ComfyUiRunResult> {
  const { config, graph, outputDir, filePrefix, signal, onStatus } = opts;
  const serverUrl = normalizeComfyServerUrl(config.serverUrl);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...buildComfyAuthHeaders(config),
  };
  const clientId = `novelforge-${Date.now().toString(36)}`;

  onStatus?.('正在提交工作流到 ComfyUI 队列…');
  const submitRes = await fetchJsonWithTimeout(
    `${serverUrl}/prompt`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ prompt: graph, client_id: clientId }),
      signal,
    },
    15000,
    fetchImpl,
  );

  if (!submitRes.ok || !isRecord(submitRes.data) || typeof submitRes.data.prompt_id !== 'string') {
    throw new Error(formatNodeErrors(submitRes.data));
  }

  const promptId = submitRes.data.prompt_id;
  const deadline = Date.now() + Math.max(30, config.pollTimeoutSec || 600) * 1000;
  let pollCount = 0;

  while (Date.now() < deadline) {
    if (signal?.aborted) {
      await interruptComfy(fetchImpl, config);
      throw new Error('任务已取消');
    }

    pollCount += 1;
    const histRes = await fetchJsonWithTimeout(
      `${serverUrl}/history/${encodeURIComponent(promptId)}`,
      { method: 'GET', headers: buildComfyAuthHeaders(config), signal },
      10000,
      fetchImpl,
    );

    if (histRes.ok && isRecord(histRes.data) && isRecord(histRes.data[promptId])) {
      const entry = histRes.data[promptId];
      if (isRecord(entry.status) && entry.status.status_str === 'error') {
        throw new Error('ComfyUI 执行该镜头时报错，请检查 ComfyUI 终端日志与模型/显存配置');
      }
      const artifact = pickFirstOutputArtifact(entry.outputs);
      if (artifact) {
        onStatus?.(`正在下载 ComfyUI 生成结果 ${artifact.filename}…`);
        const viewUrl = new URL(`${serverUrl}/view`);
        viewUrl.searchParams.set('filename', artifact.filename);
        if (artifact.subfolder) viewUrl.searchParams.set('subfolder', artifact.subfolder);
        viewUrl.searchParams.set('type', artifact.type);

        const arrayBuf = await runWithTimeout(VIEW_DOWNLOAD_TIMEOUT_MS, signal, async (reqSignal) => {
          const mediaRes = await fetchImpl(viewUrl.toString(), {
            method: 'GET',
            headers: buildComfyAuthHeaders(config),
            signal: reqSignal,
          });
          if (!mediaRes.ok) {
            throw new Error(`下载 ComfyUI 生成素材失败（HTTP ${mediaRes.status}）`);
          }
          return mediaRes.arrayBuffer();
        });
        await fs.mkdir(outputDir, { recursive: true });
        const ext = path.extname(artifact.filename) || (artifact.kind === 'video' ? '.mp4' : '.png');
        const safeFile = `${filePrefix}${ext}`;
        const localPath = path.join(outputDir, safeFile);
        await fs.writeFile(localPath, Buffer.from(arrayBuf));
        return {
          promptId,
          output: {
            ...artifact,
            localPath,
          },
        };
      }
    }

    onStatus?.(`ComfyUI 渲染中（Prompt ${promptId.slice(0, 8)} · 已等待 ${Math.round((pollCount * pollIntervalMs) / 1000)}s）…`);
    await sleepWithAbort(pollIntervalMs, signal);
  }

  await interruptComfy(fetchImpl, config);
  throw new Error(`ComfyUI 渲染超时（超过 ${config.pollTimeoutSec || 600} 秒）`);
}
