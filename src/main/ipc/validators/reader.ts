// IPC 入参校验：阅读器尺寸与打开请求。

import type { OpenReaderRequest, ReaderBounds } from '../../../shared/types';
import { isFiniteNumber, isRecord } from '../guards';

export function parseReaderBounds(raw: unknown): ReaderBounds | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    !isFiniteNumber(raw.x) ||
    !isFiniteNumber(raw.y) ||
    !isFiniteNumber(raw.width) ||
    !isFiniteNumber(raw.height)
  ) {
    return null;
  }
  if (raw.width < 1 || raw.height < 1 || raw.width > 10000 || raw.height > 10000) {
    return null;
  }
  return {
    x: raw.x,
    y: raw.y,
    width: raw.width,
    height: raw.height,
  };
}

export function parseOpenReaderRequest(raw: unknown): OpenReaderRequest | null {
  if (!isRecord(raw) || typeof raw.url !== 'string' || raw.url.trim().length === 0) {
    return null;
  }
  const bounds = parseReaderBounds(raw.bounds);
  if (!bounds) {
    return null;
  }
  return {
    url: raw.url.trim(),
    bounds,
  };
}
