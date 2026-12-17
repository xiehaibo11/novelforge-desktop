// IPC 入参校验：创作者门户打开请求。

import type { OpenCreatorPortalRequest } from '../../../shared/types';
import { CREATOR_PLATFORM_IDS } from '../allowlists';
import { isOneOf, isRecord } from '../guards';
import { parseReaderBounds } from './reader';

export function parseOpenCreatorPortalRequest(raw: unknown): OpenCreatorPortalRequest | null {
  if (!isRecord(raw) || !isOneOf(raw.platform, CREATOR_PLATFORM_IDS)) return null;
  const bounds = parseReaderBounds(raw.bounds);
  if (!bounds) return null;
  if (raw.url !== undefined && typeof raw.url !== 'string') return null;
  return {
    platform: raw.platform,
    ...(raw.url && raw.url.trim().length > 0 ? { url: raw.url.trim() } : {}),
    bounds,
  };
}
