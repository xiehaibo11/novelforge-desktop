// 作家后台窗口的放行规则。纯函数；真正拦跳转的是宿主（Rust 在每次跳转、重定向和 iframe 加载时查同一份域名名单）。
import { CREATOR_PLATFORMS } from '../../../shared/constants';
import type { CreatorPlatformId } from '../../../shared/types';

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
