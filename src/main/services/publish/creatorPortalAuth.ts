// 作家后台的登录判断：只看会话里的 cookie，不碰页面。纯函数。
import { CREATOR_PLATFORMS } from '../../../shared/constants';
import type { CreatorPlatformId, CreatorPortalAuthStatus } from '../../../shared/types';
import { matchesDomainList } from './creatorPortalAllowlist';

/** 宿主交回来的一条 cookie；值只用来判断「有没有」，不落盘、不进日志 */
export interface SessionCookie {
  readonly name: string;
  readonly value: string;
  readonly domain: string;
}

const FANQIE_AUTH_COOKIE_NAMES = new Set<string>([
  'sessionid',
  'sessionid_ss',
  'sid_tt',
  'uid_tt',
  'uid_tt_ss',
]);

const NON_AUTH_COOKIE_HINTS =
  /(csrf|xsrf|mstoken|secsdk|ttwid|__ac_|s_v_web_id|webid|device_?id|fp_?token|uuid|verify_?fp)/i;

const AUTH_HINTS =
  /(session|sid_tt|uid_tt|passport|token|uin|skey|pt2gguin|ywguid|writer|author|login|auth|userid|uid|zhid|jjuid|cookie_user|access_?token|c_csc|qimao_?user|wtzw_?token|sq_?token|faloo)/i;

function isAuthCookie(platform: CreatorPlatformId, cookie: SessionCookie): boolean {
  if (cookie.value.trim().length === 0) return false;
  const name = cookie.name.trim().toLowerCase();
  if (platform === 'fanqie') return FANQIE_AUTH_COOKIE_NAMES.has(name);
  if (NON_AUTH_COOKIE_HINTS.test(name)) return false;
  return AUTH_HINTS.test(name);
}

/** 只认该平台自有登录域下的 cookie，微信/QQ 等几个平台共用的登录域不算 */
export function isPlatformCookie(platform: CreatorPlatformId, cookie: SessionCookie): boolean {
  const domain = cookie.domain.replace(/^\./, '').toLowerCase();
  return matchesDomainList(domain, CREATOR_PLATFORMS[platform].authCookieDomains);
}

/** `currentUrl` 只在窗口正开着这个平台时给 */
export function buildCreatorAuthStatus(
  platform: CreatorPlatformId,
  allCookies: readonly SessionCookie[],
  currentUrl?: string,
): CreatorPortalAuthStatus {
  const meta = CREATOR_PLATFORMS[platform];
  const platformCookies = allCookies.filter((cookie) => isPlatformCookie(platform, cookie));
  const loggedIn = platformCookies.some((c) => isAuthCookie(platform, c));
  return {
    platform,
    loggedIn,
    cookieCount: platformCookies.length,
    ...(currentUrl ? { currentUrl } : {}),
    checkedAt: new Date().toISOString(),
    summary: loggedIn
      ? `已扫码登录 ${meta.label}（本地会话持久保存，重启免重登）`
      : `未登录 ${meta.label}，支持 ${meta.qrMethods.join(' / ')}`,
  };
}

export function loggedOutCreatorStatus(platform: CreatorPlatformId): CreatorPortalAuthStatus {
  return {
    platform,
    loggedIn: false,
    cookieCount: 0,
    checkedAt: new Date().toISOString(),
    summary: `已退出 ${CREATOR_PLATFORMS[platform].label} 并清理该平台本地登录态`,
  };
}
