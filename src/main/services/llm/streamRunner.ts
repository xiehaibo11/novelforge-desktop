// HTTP 流式请求公共执行器：统一管理超时与外部中断联动信号（含 SSE 读取中途超时保护）、错误提取与脱敏。
import { resolveHttpFetch } from '../httpFetch';
import { extractUpstreamError } from './extractors';
import { postJsonAdaptive } from './paramCompat';
import { consumeSseOrJsonResponse } from './sseReader';
import { formatTimeoutSeconds } from './timeout';
import { redactSecret } from './utils';

export interface HttpStreamCallOptions {
  readonly maxTokens?: number;
  readonly signal?: AbortSignal;
  readonly onDelta?: (delta: string) => void;
}

export interface StreamingHttpRequestSpec {
  readonly providerLabel: string;
  readonly endpoint: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly requestBody: Readonly<Record<string, unknown>>;
  readonly secretForRedaction: string;
  readonly timeoutMs: number;
  readonly externalSignal?: AbortSignal;
  readonly onDelta?: (delta: string) => void;
  readonly extractDelta: (parsedEvent: unknown) => string;
  readonly extractFallbackFull: (parsedJson: unknown) => string;
}

export async function runStreamingHttpRequest(spec: StreamingHttpRequestSpec): Promise<string> {
  const controller = new AbortController();
  let timedOut = false;
  let userAborted = Boolean(spec.externalSignal?.aborted);
  if (userAborted) {
    controller.abort();
  }
  const onExternalAbort = (): void => {
    userAborted = true;
    controller.abort();
  };
  spec.externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, spec.timeoutMs);

  const httpFetch = await resolveHttpFetch();
  try {
    const response = await postJsonAdaptive(
      httpFetch,
      spec.endpoint,
      { headers: { ...spec.headers }, signal: controller.signal },
      spec.requestBody,
    );
    if (!response.ok) {
      const rawErr = await response.text();
      let parsedErr: unknown = null;
      try {
        parsedErr = rawErr ? (JSON.parse(rawErr) as unknown) : null;
      } catch {
        parsedErr = null;
      }
      const detail = extractUpstreamError(parsedErr, response.status, spec.secretForRedaction);
      throw new Error(`${spec.providerLabel} 请求失败（${response.status}）：${detail}`);
    }

    let fullText = '';
    // 传入合并了超时与用户中断的 controller.signal，确保 SSE 流中途卡死超时也能立刻中断
    const sseResult = await consumeSseOrJsonResponse(
      response,
      (payload) => {
        try {
          const delta = spec.extractDelta(JSON.parse(payload) as unknown);
          if (delta.length > 0) {
            fullText += delta;
            spec.onDelta?.(delta);
          }
        } catch {
          // 忽略非 JSON 心跳行
        }
      },
      controller.signal,
    );

    if (!sseResult.handledAsSse) {
      fullText = spec.extractFallbackFull(JSON.parse(sseResult.rawFallbackText) as unknown);
      if (fullText.length > 0) spec.onDelta?.(fullText);
    }
    if (fullText.trim().length === 0) {
      throw new Error(`${spec.providerLabel} 流式响应内容为空`);
    }
    return fullText;
  } catch (err: unknown) {
    if (userAborted) {
      throw Object.assign(new Error('生成已由用户手动停止'), { name: 'AbortError' });
    }
    if (timedOut || (err instanceof Error && err.name === 'AbortError')) {
      throw new Error(
        `${spec.providerLabel} 请求超时（超过 ${formatTimeoutSeconds(spec.timeoutMs)}），请检查网络/代理或调高超时`,
      );
    }
    if (err instanceof Error) {
      throw new Error(redactSecret(err.message, spec.secretForRedaction));
    }
    throw new Error(`${spec.providerLabel} 流式调用发生未知异常`);
  } finally {
    clearTimeout(timer);
    spec.externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}
