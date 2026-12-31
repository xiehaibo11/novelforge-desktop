// 独立窗口的命令封装：番茄阅读器、作家后台和发布页都经这里调 Rust（src-tauri/src/windows.rs）。
// 哪个平台放行哪些域名、怎样算已登录，由调用方决定；Rust 只负责照名单拦截每一次跳转。
import type { SessionCookie } from '../../../../main/services/publish/creatorPortalAuth';
import { tauriHttp } from '../http';
import { call, wellFormed } from '../invoke';

/** 窗口用的是系统自带的 WebKit 内核，所以报 Safari 的身份；带登录态抓取时也用同一个，免得站点看到两种浏览器 */
export const SITE_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15';

export interface SiteSpec {
  /** 必须以 site- 开头 */
  readonly label: string;
  /** 登录会话：fanqie-reader 或 creator-portal，各存各的 */
  readonly profile: string;
  readonly url: string;
  /** 只放行这些域名及其子域名的 HTTPS 页面 */
  readonly allowedHosts: readonly string[];
  readonly title: string;
  readonly width: number;
  readonly height: number;
  /** 页面想开新窗口时，允许的网址改在本窗口打开；不给就一律不理 */
  readonly followPopups?: boolean;
}

/** 打开窗口；同名窗口已开着就跳到新网址并提到最前。不等页面加载完 */
export function openSite(spec: SiteSpec): Promise<void> {
  return call<void>('window_open', { spec: { ...spec, userAgent: SITE_USER_AGENT } });
}

/** 在开着的窗口里跳转，不抢焦点；窗口已被关掉时报 ECLOSED */
export function navigateSite(label: string, url: string): Promise<void> {
  return call<void>('window_navigate', { label, url });
}

/** 窗口没开时是 null */
export function siteUrl(label: string): Promise<string | null> {
  return call<string | null>('window_url', { label });
}

export function reloadSite(label: string): Promise<void> {
  return call<void>('window_reload', { label });
}

/** 关掉窗口并等它真的消失；本来就没开也算成功 */
export function closeSite(label: string): Promise<void> {
  return call<void>('window_close', { label });
}

export function setSiteTitle(label: string, title: string): Promise<void> {
  return call<void>('window_set_title', { label, title });
}

/**
 * 在页面里跑一段脚本（一个表达式，可以是立即执行的 async 函数），拿回能转成 JSON 的结果。
 * 失败时 HostError.code：ECLOSED 窗口没了、ESCRIPT 脚本出错（message 是页面里的报错）、
 * ENAVIGATED 页面中途跳走、ETIMEDOUT 超时。
 */
export function runInSite(label: string, script: string, timeoutMs: number): Promise<unknown> {
  return call<unknown>('window_run', { label, script: wellFormed(script), timeoutMs });
}

/** 会话里的 cookie；给了网址就只回该随它发出的那些。窗口没开也能查 */
export function siteCookies(profile: string, url?: string): Promise<SessionCookie[]> {
  return call<SessionCookie[]>('window_cookies', { profile, url });
}

/** 删掉这些域名（含子域名）下的 cookie，回没删掉的条数 */
export function deleteSiteCookies(profile: string, domains: readonly string[]): Promise<number> {
  return call<number>('window_delete_cookies', { profile, domains });
}

/** 清空整个会话，回没删掉的 cookie 条数 */
export function clearSiteProfile(profile: string): Promise<number> {
  return call<number>('window_clear_profile', { profile });
}

function headerPairs(init: HeadersInit | undefined): [string, string][] {
  if (!init) return [];
  if (init instanceof Headers) return [...init.entries()];
  return Array.isArray(init) ? init.map(([name, value]) => [name, value]) : Object.entries(init);
}

/** 带着会话的登录态发一个请求，窗口没开也能用。调用方自己带的 Cookie 头不算数 */
export async function sessionFetch(profile: string, url: string, init: RequestInit = {}): Promise<Response> {
  const cookies = await siteCookies(profile, url);
  const headers = headerPairs(init.headers).filter(([name]) => name.toLowerCase() !== 'cookie');
  if (cookies.length > 0) headers.push(['Cookie', cookies.map((c) => `${c.name}=${c.value}`).join('; ')]);
  if (!headers.some(([name]) => name.toLowerCase() === 'user-agent')) headers.push(['User-Agent', SITE_USER_AGENT]);
  return tauriHttp.fetch(url, { ...init, headers });
}
