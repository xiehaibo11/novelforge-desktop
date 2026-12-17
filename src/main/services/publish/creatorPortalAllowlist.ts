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
