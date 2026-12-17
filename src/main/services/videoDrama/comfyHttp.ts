import type { ComfyUiConfig } from '../../../shared/types';

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function normalizeComfyServerUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new Error('请先填写 ComfyUI 服务地址（如 http://127.0.0.1:8188）');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('ComfyUI 服务地址格式无效，请以 http:// 或 https:// 开头');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('ComfyUI 服务地址仅支持 http:// 或 https:// 协议');
  }
  // 远程服务的令牌不能明文传输，仅本机回环地址允许 http
  if (parsed.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)) {
    throw new Error('ComfyUI 远程服务地址必须使用 https://（仅 localhost / 127.0.0.1 / ::1 允许 http://）');
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

export function buildComfyAuthHeaders(config: Pick<ComfyUiConfig, 'authHeader' | 'authToken'>): Record<string, string> {
  const token = config.authToken.trim();
  if (!token) {
    return {};
  }
  const headerName = config.authHeader.trim() || 'Authorization';
  const value =
    headerName.toLowerCase() === 'authorization' && !/^(Bearer|Basic|Token)\s+/i.test(token)
      ? `Bearer ${token}`
      : token;
  return { [headerName]: value };
}

export async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  fetchImpl: FetchLike,
): Promise<{ ok: boolean; status: number; data: unknown; rawText: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const externalSignal = init.signal;
  const onExternalAbort = (): void => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  try {
    const res = await fetchImpl(url, { ...init, signal: controller.signal });
    const rawText = await res.text();
    let data: unknown = null;
    try {
      data = rawText ? (JSON.parse(rawText) as unknown) : null;
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data, rawText };
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

/** 在超时与外部取消信号共同约束下执行 fn（覆盖响应体读取）。 */
export async function runWithTimeout<T>(
  timeoutMs: number,
  externalSignal: AbortSignal | undefined,
  fn: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = (): void => controller.abort();
  if (externalSignal?.aborted) {
    controller.abort();
  } else {
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
  }
  try {
    return await fn(controller.signal);
  } catch (err: unknown) {
    if (externalSignal?.aborted) {
      throw new Error('任务已取消');
    }
    if (controller.signal.aborted) {
      throw new Error(`ComfyUI 请求超时（>${Math.round(timeoutMs / 1000)}秒）`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('任务已取消'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error('任务已取消'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
