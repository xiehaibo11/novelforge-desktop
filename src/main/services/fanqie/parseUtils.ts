import type { FanqieChannel, FanqieRankType } from '../../../shared/types';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function pickString(obj: Record<string, unknown>, keys: readonly string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
      return String(val);
    }
  }
  return '';
}

export function pickNumber(obj: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
    if (typeof val === 'string' && val.trim().length > 0) {
      const parsed = Number(val.trim());
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return null;
}

export function pickPositiveNumber(obj: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      return val;
    }
    if (typeof val === 'string' && val.trim().length > 0) {
      const parsed = Number(val.trim());
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }
  return null;
}

export function formatReadCount(
  rawText: string,
  readCountValue: number | null,
  hotValue: number | null,
): string {
  if (rawText.length > 0 && /\d/.test(rawText)) {
    return rawText.includes('在读') || rawText.includes('人气') || rawText.includes('热度')
      ? rawText
      : `${rawText}人在读`;
  }
  if (readCountValue !== null && readCountValue > 0) {
    if (readCountValue >= 10000) {
      return `${(readCountValue / 10000).toFixed(1)}万人在读`;
    }
    return `${Math.round(readCountValue)}人在读`;
  }
  if (hotValue !== null && hotValue > 0) {
    if (hotValue >= 10000) {
      return `${(hotValue / 10000).toFixed(1)}万热度`;
    }
    return `${Math.round(hotValue)}热度`;
  }
  return '热门在读';
}

export function formatWordCount(
  rawText: string,
  numericValue: number | null,
  status: '连载中' | '已完结',
): string {
  if (rawText.length > 0) {
    return rawText.includes('字') ? rawText : `${rawText}字`;
  }
  if (numericValue !== null && numericValue > 0) {
    if (numericValue >= 10000) {
      return `${(numericValue / 10000).toFixed(1)}万字`;
    }
    return `${Math.round(numericValue)}字`;
  }
  return status === '已完结' ? '全本已完结' : '连载更新中';
}

export function stripInlineHtml(raw: string): string {
  return raw.replace(/<\/?(?:em|strong|b|span|i)[^>]*>/gi, '');
}

export function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeChannel(raw: unknown): FanqieChannel {
  if (raw === 'female' || raw === 'featured') {
    return raw;
  }
  return 'male';
}

export function normalizeRankType(raw: unknown): FanqieRankType {
  if (
    raw === 'new' ||
    raw === 'hot' ||
    raw === 'complete' ||
    raw === 'rising' ||
    raw === 'curated'
  ) {
    return raw;
  }
  return 'read';
}
