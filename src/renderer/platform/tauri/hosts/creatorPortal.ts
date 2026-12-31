// 作家后台：开成一个独立窗口，各平台共用一个登录会话（和一键发番茄的窗口是同一个）。界面给的位置和大小用不上。
import { CREATOR_PLATFORMS } from '@shared/constants';
import type { CreatorPlatformId, CreatorPortalAuthStatus } from '@shared/types';
import type { CreatorPortalHost } from '../../../../main/core';
import { isAllowedCreatorPortalUrl } from '../../../../main/services/publish/creatorPortalAllowlist';
import { buildCreatorAuthStatus, loggedOutCreatorStatus } from '../../../../main/services/publish/creatorPortalAuth';
import { closeSite, deleteSiteCookies, openSite, reloadSite, siteCookies, siteUrl } from './siteWindow';

export const PORTAL_PROFILE = 'creator-portal';
const LABEL = 'site-portal';

/** 窗口里现在开着哪个平台；窗口被作者关掉后它会过时，所以用之前都要再问一次窗口还在不在 */
let activePlatform: CreatorPlatformId | null = null;

async function statusOf(platform: CreatorPlatformId): Promise<CreatorPortalAuthStatus> {
  const [cookies, currentUrl] = await Promise.all([
    siteCookies(PORTAL_PROFILE),
    activePlatform === platform ? siteUrl(LABEL) : null,
  ]);
  return buildCreatorAuthStatus(platform, cookies, currentUrl ?? undefined);
}

export const tauriCreatorPortal: CreatorPortalHost = {
  async open(platform, _bounds, url) {
    const meta = CREATOR_PLATFORMS[platform];
    if (!meta) throw new Error('不支持的创作者平台');
    const target = isAllowedCreatorPortalUrl(platform, url?.trim() || meta.url);
    if (!target) throw new Error(`仅允许加载 ${meta.label} 官方 HTTPS 域名页面`);
    activePlatform = platform;
    try {
      await openSite({
        label: LABEL,
        profile: PORTAL_PROFILE,
        url: target,
        allowedHosts: meta.allowedDomains,
        title: `${meta.label} · 作家后台`,
        width: 1280,
        height: 860,
        followPopups: true,
      });
    } catch (err: unknown) {
      throw new Error(`加载 ${meta.label} 失败：${err instanceof Error ? err.message : String(err)}`);
    }
    return target;
  },
  resize: () => undefined,
  reload: () => reloadSite(LABEL),
  close: () => closeSite(LABEL),
  getAuthStatus: statusOf,
  async getAllAuthStatuses() {
    const cookies = await siteCookies(PORTAL_PROFILE);
    const currentUrl = activePlatform ? await siteUrl(LABEL) : null;
    return (Object.keys(CREATOR_PLATFORMS) as CreatorPlatformId[]).map((platform) =>
      buildCreatorAuthStatus(platform, cookies, platform === activePlatform ? (currentUrl ?? undefined) : undefined),
    );
  },
  async logout(platform) {
    if (activePlatform === platform) await closeSite(LABEL);
    // 只清该平台自有登录域的 cookie，微信/QQ 等几个平台共用的登录域不动
    const left = await deleteSiteCookies(PORTAL_PROFILE, CREATOR_PLATFORMS[platform].authCookieDomains);
    if (left > 0) throw new Error(`${CREATOR_PLATFORMS[platform].label} 的登录态没有清干净，请再点一次退出`);
    return loggedOutCreatorStatus(platform);
  },
};
