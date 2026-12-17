import {
  DEFAULT_FANQIE_CATEGORY_URL,
  DEFAULT_FANQIE_RANKING_URL,
  DEFAULT_FANQIE_SEARCH_URL,
  LEGACY_FANQIE_RANKING_URL,
  PREVIOUS_FANQIE_RANKING_URL,
} from '../../../shared/constants';
import type { FanqieChannel, FanqieRankType } from '../../../shared/types';
import { CHANNEL_TYPE_MAP, RANK_TYPE_MAP } from './constants';

export function buildRankingEndpoint(
  template: string,
  channel: FanqieChannel,
  rankType: FanqieRankType,
  limit: number,
  offset: number,
): string {
  const trimmed = template.trim();
  const normalizedTemplate =
    trimmed === LEGACY_FANQIE_RANKING_URL || trimmed === PREVIOUS_FANQIE_RANKING_URL
      ? DEFAULT_FANQIE_RANKING_URL
      : trimmed;
  const withVars = normalizedTemplate
    .replace(/\{limit\}/g, String(limit))
    .replace(/\{offset\}/g, String(offset))
    .replace(/\{channelType\}/g, CHANNEL_TYPE_MAP[channel])
    .replace(/\{gender\}/g, CHANNEL_TYPE_MAP[channel])
    .replace(/\{sideType\}/g, RANK_TYPE_MAP[rankType])
    .replace(/\{rankType\}/g, RANK_TYPE_MAP[rankType]);
  if (offset > 0 && !normalizedTemplate.includes('{offset}')) {
    return withVars.replace(/([?&])offset=\d+/, `$1offset=${offset}`);
  }
  return withVars;
}

export function buildCategoryEndpoint(
  template: string | undefined,
  channel: FanqieChannel,
  categoryId: string,
  limit: number,
  offset: number,
): string {
  const base =
    template && template.trim().length > 0 ? template.trim() : DEFAULT_FANQIE_CATEGORY_URL;
  const genderCode = channel === 'female' ? '0' : '1';
  return base
    .replace(/\{gender\}/g, genderCode)
    .replace(/\{channelType\}/g, genderCode)
    .replace(/\{categoryId\}/g, encodeURIComponent(categoryId))
    .replace(/\{limit\}/g, String(limit))
    .replace(/\{offset\}/g, String(offset));
}

export function buildSearchEndpoint(
  template: string | undefined,
  query: string,
  limit: number,
  offset: number,
): string {
  const base =
    template && template.trim().length > 0 ? template.trim() : DEFAULT_FANQIE_SEARCH_URL;
  return base
    .replace(/\{query\}/g, encodeURIComponent(query))
    .replace(/\{keyword\}/g, encodeURIComponent(query))
    .replace(/\{limit\}/g, String(limit))
    .replace(/\{offset\}/g, String(offset));
}
