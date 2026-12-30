import type { Event, WebContents } from 'electron';
import { CREATOR_PLATFORMS } from '../../../shared/constants';
import type { CreatorPlatformId } from '../../../shared/types';

export const CREATOR_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
export const CREATOR_PORTAL_PARTITION = 'persist:creator-portal';

export function matchesDomainList(hostname: string, domains: readonly string[]): boolean {
  const lower = hostname.toLowerCase();
  return domains.some((domain) => lower === domain || lower.endsWith(`.${domain}`));
}

export function isAllowedCreatorPortalUrl(
  platform: CreatorPlatformId,
  rawUrl: string,
): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') {
    return null;
  }
  const meta = CREATOR_PLATFORMS[platform];
  if (!meta) {
    return null;
  }
  if (!matchesDomainList(parsed.hostname, meta.allowedDomains)) {
    return null;
  }
  return parsed.toString();
}

/** 重定向与 iframe 内导航同样要过白名单，否则可被 30x 或子框架绕过 */
export function guardPortalNavigation(contents: WebContents, getPlatform: () => CreatorPlatformId): void {
  const guard = (event: Event, targetUrl: string): void => {
    if (!isAllowedCreatorPortalUrl(getPlatform(), targetUrl)) {
      event.preventDefault();
    }
  };
  contents.on('will-navigate', (event, targetUrl) => guard(event, targetUrl));
  contents.on('will-redirect', (event, targetUrl) => guard(event, targetUrl));
  contents.on('will-frame-navigate', (event) => guard(event, event.url));
  // 番茄写作页会拦截离开，而 Electron 不弹确认框，页面就卡住出不来；番茄自己会存云端草稿，直接放行
  contents.on('will-prevent-unload', (event) => {
    if (getPlatform() === 'fanqie') event.preventDefault();
  });
}
