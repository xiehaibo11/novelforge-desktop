import type { FanqieApiConfig, FanqieBook, FanqieBookDirectoryResponse } from '../../../shared/types';
import { DEFAULT_USER_AGENT, MAX_CACHE_ENTRIES, MAX_DIRECTORY_CACHE_ENTRIES } from './constants';

export interface CacheEntry {
  books: FanqieBook[];
  fetchedAt: string;
  expiresAt: number;
  hasMore: boolean;
  nextOffset: number;
}

export interface DirectoryCacheEntry {
  response: FanqieBookDirectoryResponse;
  expiresAt: number;
}


/** 单个 FanqieService 实例的可变运行时状态（缓存、限流时间戳与注入依赖），由门面持有并传给各模块函数 */
export interface FanqieRuntime {
  readonly getConfig: () => Promise<FanqieApiConfig>;
  readonly maxRetries: number;
  readonly retryBaseDelayMs: number;
  readonly directoryFetcher?: (url: string, init: RequestInit) => Promise<Response>;
  readonly cache: Map<string, CacheEntry>;
  readonly directoryCache: Map<string, DirectoryCacheEntry>;
  nextAllowedAt: number;
}

export function sleep(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}


export async function enforceRateLimit(rt: FanqieRuntime, minIntervalMs: number): Promise<void> {
  if (minIntervalMs <= 0) {
    rt.nextAllowedAt = Date.now();
    return;
  }
  const now = Date.now();
  const scheduledAt = Math.max(now, rt.nextAllowedAt);
  rt.nextAllowedAt = scheduledAt + minIntervalMs;
  const waitMs = scheduledAt - now;
  if (waitMs > 0) {
    await sleep(waitMs);
  }
}

export async function fetchWithRetry(
  rt: FanqieRuntime,
  endpoint: string,
  timeoutMs: number,
  customFetch?: (url: string, init: RequestInit) => Promise<Response>,
): Promise<unknown> {
  let lastError: Error = new Error('未知抓取错误');
  const doFetch = customFetch ?? ((url: string, init: RequestInit) => fetch(url, init));

  for (let attempt = 0; attempt <= rt.maxRetries; attempt += 1) {
    if (attempt > 0) {
      const delay = rt.retryBaseDelayMs * Math.pow(2, attempt - 1);
      await sleep(delay);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);

    try {
      const response = await doFetch(endpoint, {
        method: 'GET',
        headers: {
          'User-Agent': DEFAULT_USER_AGENT,
          Accept: 'application/json, text/plain, */*',
          'Accept-Language': 'zh-CN,zh;q=0.9',
        },
        signal: controller.signal,
      });

      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`远端服务返回 HTTP ${response.status}`);
        continue;
      }
      if (!response.ok) {
        throw new Error(`远端接口拒绝访问（HTTP ${response.status}）`);
      }

      const text = await response.text();
      try {
        return JSON.parse(text) as unknown;
      } catch {
        throw new Error('远端响应非有效 JSON（可能触发风控或接口格式已变更）');
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        lastError = new Error(`请求超时（>${timeoutMs}ms）`);
        continue;
      }
      const message = err instanceof Error ? err.message : '网络请求异常';
      const isNonRetryable =
        message.includes('拒绝访问') || message.includes('非有效 JSON');
      if (isNonRetryable) {
        throw new Error(message);
      }
      lastError = new Error(message);
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError;
}

export function setCacheEntry(rt: FanqieRuntime, key: string, entry: CacheEntry): void {
  const now = Date.now();
  for (const [existingKey, existingValue] of rt.cache.entries()) {
    if (existingValue.expiresAt <= now) {
      rt.cache.delete(existingKey);
    }
  }
  if (rt.cache.has(key)) {
    rt.cache.delete(key);
  }
  while (rt.cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = rt.cache.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    rt.cache.delete(oldestKey);
  }
  rt.cache.set(key, entry);
}

export function setDirectoryCacheEntry(rt: FanqieRuntime, key: string, entry: DirectoryCacheEntry): void {
  const now = Date.now();
  for (const [existingKey, existingValue] of rt.directoryCache.entries()) {
    if (existingValue.expiresAt <= now) {
      rt.directoryCache.delete(existingKey);
    }
  }
  if (rt.directoryCache.has(key)) {
    rt.directoryCache.delete(key);
  }
  while (rt.directoryCache.size >= MAX_DIRECTORY_CACHE_ENTRIES) {
    const oldestKey = rt.directoryCache.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    rt.directoryCache.delete(oldestKey);
  }
  rt.directoryCache.set(key, entry);
}
