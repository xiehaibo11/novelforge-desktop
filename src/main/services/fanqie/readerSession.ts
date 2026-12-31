// 番茄阅读器窗口的放行规则和登录判断。纯函数；窗口本身由宿主开。
import type { FanqieAuthSessionStatus } from '../../../shared/types';

/** 阅读器只许停在番茄官网；带登录态抓目录也只发给这些域名 */
export const FANQIE_READER_DOMAINS: readonly string[] = ['fanqienovel.com'];

const AUTH_COOKIE_NAMES = new Set<string>([
  'sessionid',
  'sessionid_ss',
  'sid_tt',
  'uid_tt',
  'uid_tt_ss',
  'passport_auth_status',
  'passport_auth_status_ss',
]);

export function isAllowedFanqieUrl(rawUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'fanqienovel.com' && !host.endsWith('.fanqienovel.com')) {
    return null;
  }
  return parsed.toString();
}

/** `cookies` 是阅读器会话里的全部 cookie；只数番茄域名下的 */
export function buildFanqieAuthStatus(
  cookies: readonly { readonly name: string; readonly value: string; readonly domain: string }[],
): FanqieAuthSessionStatus {
  const own = cookies.filter((c) => {
    const host = c.domain.replace(/^\./, '').toLowerCase();
    return host === 'fanqienovel.com' || host.endsWith('.fanqienovel.com');
  });
  const hasAuthCookie = own.some((c) => AUTH_COOKIE_NAMES.has(c.name) && c.value.trim().length > 0);
  return {
    loggedIn: hasAuthCookie,
    cookieCount: own.length,
    checkedAt: new Date().toISOString(),
    note: hasAuthCookie
      ? '已持久化保存番茄官方账号登录态（重启软件免重登）；具体章节网页解锁范围由番茄官网按账号 SVIP 权益实时判定。'
      : '尚未登录番茄官方账号；可在应用内通过番茄官方扫码或手机号登录，登录后将自动本地持久化保存会话。',
  };
}

export function clearedFanqieAuthStatus(): FanqieAuthSessionStatus {
  return {
    loggedIn: false,
    cookieCount: 0,
    checkedAt: new Date().toISOString(),
    note: '已退出番茄官方账号并清除本地持久化会话。',
  };
}
