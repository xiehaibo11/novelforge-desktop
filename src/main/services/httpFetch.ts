import { getPlatform } from '../platform';

export type HttpFetchFn = (url: string, init?: RequestInit) => Promise<Response>;

/** 走宿主的网络栈（继承系统代理）。界面层自带的 fetch 会被跨域和 CSP 拦住，核心代码一律用这个 */
export const hostFetch: HttpFetchFn = (url, init) => getPlatform().http.fetch(url, init);

/** 沿用旧签名：调用方每次请求前取一次 */
export async function resolveHttpFetch(): Promise<HttpFetchFn> {
  return hostFetch;
}
