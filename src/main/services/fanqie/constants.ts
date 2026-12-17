import { FANQIE_CHANNEL_META, FANQIE_RANK_META } from '../../../shared/constants';
import type { FanqieChannel, FanqieRankType } from '../../../shared/types';

export const CACHE_TTL_MS = 3 * 60 * 1000;
export const DIRECTORY_CACHE_TTL_MS = 5 * 60 * 1000;
export const MAX_CACHE_ENTRIES = 120;
export const MAX_DIRECTORY_CACHE_ENTRIES = 80;
export const DEFAULT_MAX_RETRIES = 2;
export const DEFAULT_RETRY_BASE_DELAY_MS = 600;
export const MAX_BATCH_CONCURRENCY = 2;
export const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// 实测 api-lf.fanqiesdk.com rank_list/v2 参数映射：
// type=1 男频 / type=0 女频 / type=3 精选综合；
// side_type=10 阅读榜 / 15 新书榜 / 17 巅峰热榜 / 11 完结榜 / 12 飙升热推 / 13 口碑精选
export const CHANNEL_TYPE_MAP: Readonly<Record<FanqieChannel, string>> = {
  male: '1',
  female: '0',
  featured: '3',
};

export const RANK_TYPE_MAP: Readonly<Record<FanqieRankType, string>> = {
  read: '10',
  new: '15',
  hot: '17',
  complete: '11',
  rising: '12',
  curated: '13',
};

export const CHANNEL_LABEL_MAP: Readonly<Record<FanqieChannel, string>> = Object.fromEntries(
  FANQIE_CHANNEL_META.map((item) => [item.value, item.label]),
) as Record<FanqieChannel, string>;

export const RANK_LABEL_MAP: Readonly<Record<FanqieRankType, string>> = Object.fromEntries(
  FANQIE_RANK_META.map((item) => [item.value, item.label]),
) as Record<FanqieRankType, string>;
