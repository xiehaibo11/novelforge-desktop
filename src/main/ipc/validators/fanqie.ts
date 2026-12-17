// IPC 入参校验：番茄抓取与批量请求。

import type { FanqieBatchRequest, FanqieChannel, FanqieFetchRequest, FanqieRankType } from '../../../shared/types';
import { FANQIE_API_MODES, FANQIE_CHANNELS, FANQIE_RANK_TYPES } from '../allowlists';
import { isFiniteNumber, isOneOf, isRecord, isStringArray } from '../guards';

export function parseFanqieFetchRequest(raw: unknown): FanqieFetchRequest | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (!isOneOf(raw.channel, FANQIE_CHANNELS) || !isOneOf(raw.rankType, FANQIE_RANK_TYPES)) {
    return null;
  }

  const req: FanqieFetchRequest = {
    channel: raw.channel,
    rankType: raw.rankType,
  };

  if (raw.mode !== undefined) {
    if (!isOneOf(raw.mode, FANQIE_API_MODES)) {
      return null;
    }
    req.mode = raw.mode;
  }
  if (raw.categoryId !== undefined) {
    if (typeof raw.categoryId !== 'string') {
      return null;
    }
    req.categoryId = raw.categoryId;
  }
  if (raw.limit !== undefined) {
    if (!isFiniteNumber(raw.limit) || raw.limit < 1 || raw.limit > 100) {
      return null;
    }
    req.limit = Math.floor(raw.limit);
  }
  if (raw.offset !== undefined) {
    if (!isFiniteNumber(raw.offset) || raw.offset < 0 || raw.offset > 5000) {
      return null;
    }
    req.offset = Math.floor(raw.offset);
  }
  if (raw.pages !== undefined) {
    if (!isFiniteNumber(raw.pages) || raw.pages < 1 || raw.pages > 5) {
      return null;
    }
    req.pages = Math.floor(raw.pages);
  }
  if (raw.keyword !== undefined) {
    if (typeof raw.keyword !== 'string') {
      return null;
    }
    req.keyword = raw.keyword;
  }
  if (raw.forceRefresh !== undefined) {
    if (typeof raw.forceRefresh !== 'boolean') {
      return null;
    }
    req.forceRefresh = raw.forceRefresh;
  }

  return req;
}

export function parseFanqieBatchRequest(raw: unknown): FanqieBatchRequest | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (!Array.isArray(raw.channels) || !Array.isArray(raw.rankTypes) || !Array.isArray(raw.categoryIds)) {
    return null;
  }
  const channels: FanqieChannel[] = [];
  for (const item of raw.channels) {
    if (!isOneOf(item, FANQIE_CHANNELS)) {
      return null;
    }
    channels.push(item);
  }
  const rankTypes: FanqieRankType[] = [];
  for (const item of raw.rankTypes) {
    if (!isOneOf(item, FANQIE_RANK_TYPES)) {
      return null;
    }
    rankTypes.push(item);
  }
  if (!isStringArray(raw.categoryIds)) {
    return null;
  }
  if (channels.length * rankTypes.length === 0 && raw.categoryIds.length === 0) {
    return null;
  }

  const req: FanqieBatchRequest = {
    channels,
    rankTypes,
    categoryIds: [...raw.categoryIds].slice(0, 40),
  };
  if (raw.pagesPerSource !== undefined) {
    if (!isFiniteNumber(raw.pagesPerSource) || raw.pagesPerSource < 1 || raw.pagesPerSource > 3) {
      return null;
    }
    req.pagesPerSource = Math.floor(raw.pagesPerSource);
  }
  if (raw.limitPerPage !== undefined) {
    if (!isFiniteNumber(raw.limitPerPage) || raw.limitPerPage < 5 || raw.limitPerPage > 50) {
      return null;
    }
    req.limitPerPage = Math.floor(raw.limitPerPage);
  }
  if (raw.keyword !== undefined) {
    if (typeof raw.keyword !== 'string') {
      return null;
    }
    req.keyword = raw.keyword;
  }
  if (raw.forceRefresh !== undefined) {
    if (typeof raw.forceRefresh !== 'boolean') {
      return null;
    }
    req.forceRefresh = raw.forceRefresh;
  }
  return req;
}
