export type HttpFetchFn = (url: string, init: RequestInit) => Promise<Response>;

type ElectronNetFetch = (
  input: string,
  init?: RequestInit & { bypassCustomProtocolHandlers?: boolean },
) => Promise<Response>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractElectronNetFetch(mod: unknown): ElectronNetFetch | null {
  if (!isRecord(mod)) {
    return null;
  }
  const appVal = mod.app;
  const netVal = mod.net;
  if (!isRecord(appVal) || !isRecord(netVal)) {
    return null;
  }
  const isReady = appVal.isReady;
  const netFetch = netVal.fetch;
  if (typeof isReady !== 'function' || typeof netFetch !== 'function') {
    return null;
  }
  if (!Boolean((isReady as () => unknown)())) {
    return null;
  }
  return (input, init) => (netFetch as ElectronNetFetch).call(netVal, input, init);
}

/**
 * 解析当前运行时最佳 HTTP Fetch 实现：
 * - 在 Electron 主进程就绪时优先使用 `electron.net.fetch`（走 Chromium 网络栈，自动继承系统代理）
 * - 在 Vitest / 纯 Node 环境下平滑回退 `globalThis.fetch`
 */
export async function resolveHttpFetch(): Promise<HttpFetchFn> {
  if (typeof process !== 'undefined' && typeof process.versions?.electron === 'string') {
    try {
      const electronMod: unknown = await import('electron');
      const netFetch = extractElectronNetFetch(electronMod);
      if (netFetch) {
        return (url, init) => netFetch(url, { ...init, bypassCustomProtocolHandlers: true });
      }
    } catch {
      // 非 Electron 运行时回退标准 fetch
    }
  }
  return (url, init) => globalThis.fetch(url, init);
}
