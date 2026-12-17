import type { FanqieBook, FanqieChannel, FanqieRankType } from '../../../shared/types';
import { CHANNEL_LABEL_MAP, RANK_LABEL_MAP } from './constants';
import { filterByKeyword } from './bookFilters';
import { FANQIE_SNAPSHOT_BOOKS_1 } from './snapshotBooks1';
import { FANQIE_SNAPSHOT_BOOKS_2 } from './snapshotBooks2';

export const CURATED_FANQIE_SNAPSHOT: readonly FanqieBook[] = [...FANQIE_SNAPSHOT_BOOKS_1, ...FANQIE_SNAPSHOT_BOOKS_2];

export function getSnapshotBooks(
  channel: FanqieChannel,
  rankType: FanqieRankType,
  limit: number,
  keyword: string,
  categoryFilterName?: string,
): FanqieBook[] {
  const channelBooks =
    channel === 'featured'
      ? [...CURATED_FANQIE_SNAPSHOT]
      : CURATED_FANQIE_SNAPSHOT.filter((book) => book.channel === channel);
  const exactRank = channelBooks.filter((book) => book.rankType === rankType);
  const otherRanks = channelBooks.filter((book) => book.rankType !== rankType);
  const ordered = [...exactRank, ...otherRanks];
  const categoryMatched = categoryFilterName
    ? ordered.filter(
        (book) =>
          book.category.includes(categoryFilterName) ||
          book.tags.some((tag) => tag.includes(categoryFilterName)),
      )
    : ordered;
  const pool = categoryMatched.length > 0 ? categoryMatched : ordered;
  const label = categoryFilterName
    ? `离线快照·${categoryFilterName}`
    : `离线快照·${CHANNEL_LABEL_MAP[channel]}·${RANK_LABEL_MAP[rankType]}`;

  const combined = pool.map((book, idx) => {
    // 回退书目保留原榜单，并单独标注来源，不冒充当前请求的榜单
    const bookLabel =
      book.rankType === rankType
        ? label
        : `${label}（榜单回退：${RANK_LABEL_MAP[book.rankType]}）`;
    return {
      ...book,
      tags: [...book.tags],
      rankPosition: idx + 1,
      source: 'offline-snapshot' as const,
      sourceLabel: bookLabel,
      matchedSources: [`${bookLabel} #${idx + 1}`],
    };
  });

  const filtered = filterByKeyword(combined, keyword);
  return filtered.slice(0, limit);
}
