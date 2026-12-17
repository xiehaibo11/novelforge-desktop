import type { FanqieApiMode } from '../../../shared/types';
import { isRecord } from './parseUtils';

export function extractRawBookArray(payload: unknown): unknown[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  if (!isRecord(payload)) {
    return [];
  }
  const directKeys = [
    'result',
    'ret_data',
    'book_list',
    'rank_list',
    'result_data',
    'list',
    'data_list',
    'items',
  ];
  for (const key of directKeys) {
    if (Array.isArray(payload[key])) {
      return payload[key];
    }
  }
  const data = payload.data;
  if (Array.isArray(data)) {
    return data;
  }
  if (isRecord(data)) {
    for (const key of directKeys) {
      if (Array.isArray(data[key])) {
        return data[key];
      }
    }
    if (Array.isArray(data.data)) {
      return data.data;
    }
    if (isRecord(data.data)) {
      for (const key of directKeys) {
        if (Array.isArray(data.data[key])) {
          return data.data[key];
        }
      }
    }
  }
  return [];
}

export function extractHasMoreFlag(payload: unknown): boolean | null {
  if (!isRecord(payload) || !isRecord(payload.data)) {
    return null;
  }
  const raw = payload.data.has_more;
  if (typeof raw === 'boolean') {
    return raw;
  }
  if (typeof raw === 'number') {
    return raw > 0;
  }
  return null;
}

export function extractNextOffset(
  payload: unknown,
  currentOffset: number,
  rawCount: number,
  mode: FanqieApiMode,
  limit: number,
): number {
  if (isRecord(payload) && isRecord(payload.data)) {
    const serverOffset = payload.data.offset;
    if (
      typeof serverOffset === 'number' &&
      Number.isFinite(serverOffset) &&
      Math.floor(serverOffset) > currentOffset
    ) {
      return Math.floor(serverOffset);
    }
  }
  if (mode === 'ranking') {
    return currentOffset + (rawCount > 0 ? rawCount : limit);
  }
  return currentOffset + rawCount;
}

export function extractSideInfoBar(item: Record<string, unknown>): {
  category?: string;
  status?: string;
  readCountText?: string;
  scoreText?: string;
} {
  if (!isRecord(item.side_info_bar)) {
    return {};
  }
  const bar = item.side_info_bar;
  const result: {
    category?: string;
    status?: string;
    readCountText?: string;
    scoreText?: string;
  } = {};

  if (Array.isArray(bar.side_info)) {
    for (const entry of bar.side_info) {
      if (!isRecord(entry)) {
        continue;
      }
      const type = typeof entry.type === 'string' ? entry.type : '';
      const value = typeof entry.value === 'string' ? entry.value.trim() : '';
      if (!value) {
        continue;
      }
      if (type === 'category' && !result.category) {
        result.category = value;
      } else if (type === 'creation_status' && !result.status) {
        result.status = value;
      } else if (type === 'read_count' && !result.readCountText) {
        result.readCountText = value;
      }
    }
  }
  if (Array.isArray(bar.corner_info)) {
    for (const entry of bar.corner_info) {
      if (!isRecord(entry)) {
        continue;
      }
      const value = typeof entry.value === 'string' ? entry.value.trim() : '';
      if (entry.type === 'score' && value) {
        result.scoreText = value.replace(/分$/, '');
      }
    }
  }
  return result;
}
