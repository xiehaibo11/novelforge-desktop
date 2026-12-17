import type {
  FanqieApiMode,
  FanqieBook,
  FanqieChannel,
  FanqieFetchRequest,
  FanqieFetchResponse,
} from '../../../shared/types';
import { FANQIE_CATEGORIES } from '../../../shared/constants';
import { CACHE_TTL_MS, CHANNEL_LABEL_MAP, RANK_LABEL_MAP } from './constants';
import { buildCategoryEndpoint, buildRankingEndpoint, buildSearchEndpoint } from './endpoints';
import { computeTrendStats, filterByKeyword } from './bookFilters';
import { parseBookItems } from './bookParser';
import { extractHasMoreFlag, extractNextOffset, extractRawBookArray } from './payloadExtract';
import { getSnapshotBooks } from './snapshot';
import { isValidHttpUrl, normalizeChannel, normalizeRankType } from './parseUtils';
import { enforceRateLimit, fetchWithRetry, setCacheEntry, type FanqieRuntime } from './runtime';

export async function fetchRanking(rt: FanqieRuntime, req: FanqieFetchRequest): Promise<FanqieFetchResponse> {
  const config = await rt.getConfig();
  const mode: FanqieApiMode =
    req.mode === 'category' || req.mode === 'search' ? req.mode : 'ranking';
  const channel = normalizeChannel(req.channel);
  const rankType = normalizeRankType(req.rankType);
  const limit = Math.min(50, Math.max(1, Math.round(req.limit ?? 20)));
  const offset = Math.max(0, Math.round(req.offset ?? 0));
  const pages = Math.min(5, Math.max(1, Math.round(req.pages ?? 1)));
  const keyword = (req.keyword ?? '').trim();
  const categoryId = (req.categoryId ?? '').trim() || (channel === 'female' ? '267' : '257');
  const forceRefresh = Boolean(req.forceRefresh);

  const categoryMeta = FANQIE_CATEGORIES.find((item) => item.id === categoryId);
  const effectiveChannel: FanqieChannel =
    mode === 'category' && categoryMeta ? categoryMeta.channel : channel;
  const sourceLabel =
    mode === 'category'
      ? `${effectiveChannel === 'female' ? '女频' : '男频'}分类·${categoryMeta?.name ?? categoryId}`
      : mode === 'search'
        ? `公开搜书·${keyword || '热门'}`
        : `${CHANNEL_LABEL_MAP[channel]}·${RANK_LABEL_MAP[rankType]}`;

  const buildPageUrl = (pageOffset: number): string => {
    if (mode === 'category') {
      return buildCategoryEndpoint(
        config.categoryApiTemplate,
        effectiveChannel,
        categoryId,
        limit,
        pageOffset,
      );
    }
    if (mode === 'search') {
      return buildSearchEndpoint(
        config.searchApiTemplate,
        keyword || '穿书',
        limit,
        pageOffset,
      );
    }
    return buildRankingEndpoint(
      config.rankingApiTemplate,
      channel,
      rankType,
      limit,
      pageOffset,
    );
  };

  const apiEndpoint = buildPageUrl(offset);
  const totalLimit = limit * pages;
  const cacheKey = `${mode}:${effectiveChannel}:${rankType}:${categoryId}:${mode === 'search' ? keyword : ''}:${limit}:${offset}:${pages}:${apiEndpoint}`;

  if (!forceRefresh) {
    const cached = rt.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      const resultBooks =
        mode === 'search'
          ? cached.books.slice(0, totalLimit)
          : filterByKeyword(cached.books, keyword).slice(0, totalLimit);
      const stats = computeTrendStats(resultBooks);
      return {
        books: resultBooks,
        fetchedAt: cached.fetchedAt,
        source: 'cached',
        apiEndpoint,
        mode,
        hasMore: cached.hasMore,
        nextOffset: cached.nextOffset,
        categoryStats: stats.categoryStats,
        tagStats: stats.tagStats,
      };
    }
  }

  try {
    if (!isValidHttpUrl(apiEndpoint)) {
      throw new Error('接口地址不是有效的 HTTP/HTTPS URL');
    }

    const timeoutMs = Math.min(30000, Math.max(500, config.timeoutMs || 8000));
    const seenIds = new Set<string>();
    const aggregatedBooks: FanqieBook[] = [];
    let currentOffset = offset;
    let hasMore = false;
    let partialWarning: string | undefined;

    for (let page = 0; page < pages; page += 1) {
      const pageUrl = buildPageUrl(currentOffset);
      let payload: unknown;
      try {
        await enforceRateLimit(rt, Math.max(0, config.minIntervalMs));
        payload = await fetchWithRetry(rt, pageUrl, timeoutMs);
      } catch (pageErr: unknown) {
        if (page > 0 && aggregatedBooks.length > 0) {
          const pageReason = pageErr instanceof Error ? pageErr.message : '网络异常';
          partialWarning = `第 ${page + 1} 页翻页抓取受限（${pageReason}），已保留前 ${page} 页共 ${aggregatedBooks.length} 本实时书目。`;
          hasMore = false;
          break;
        }
        throw pageErr;
      }

      const rawItems = extractRawBookArray(payload);
      const parsedPage = parseBookItems(
        rawItems,
        effectiveChannel,
        rankType,
        sourceLabel,
        offset + aggregatedBooks.length,
      );

      let addedInPage = 0;
      for (const book of parsedPage) {
        if (!seenIds.has(book.bookId)) {
          seenIds.add(book.bookId);
          aggregatedBooks.push({
            ...book,
            rankPosition: offset + aggregatedBooks.length + 1,
          });
          addedInPage += 1;
        }
      }

      const apiHasMore = extractHasMoreFlag(payload);
      currentOffset = extractNextOffset(
        payload,
        currentOffset,
        rawItems.length,
        mode,
        limit,
      );
      hasMore =
        mode === 'ranking'
          ? addedInPage > 0 && rawItems.length >= Math.min(limit, 20)
          : apiHasMore === true || (apiHasMore === null && addedInPage >= limit);

      if (addedInPage === 0 || !hasMore) {
        break;
      }
    }

    if (aggregatedBooks.length === 0) {
      throw new Error('远端接口未返回可解析的书目数据');
    }

    const fetchedAt = new Date().toISOString();
    if (!partialWarning) {
      setCacheEntry(rt, cacheKey, {
        books: aggregatedBooks,
        fetchedAt,
        expiresAt: Date.now() + CACHE_TTL_MS,
        hasMore,
        nextOffset: currentOffset,
      });
    }

    const finalBooks =
      mode === 'search'
        ? aggregatedBooks.slice(0, totalLimit)
        : filterByKeyword(aggregatedBooks, keyword).slice(0, totalLimit);
    const stats = computeTrendStats(finalBooks);

    return {
      books: finalBooks,
      fetchedAt,
      source: 'live-api',
      apiEndpoint,
      mode,
      hasMore,
      nextOffset: currentOffset,
      categoryStats: stats.categoryStats,
      tagStats: stats.tagStats,
      ...(partialWarning ? { warning: partialWarning } : {}),
    };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : '远端连接异常';
    if (!config.enableOfflineFallback) {
      throw new Error(`番茄榜单抓取失败：${reason}`);
    }

    const snapshotBooks = getSnapshotBooks(
      effectiveChannel,
      rankType,
      totalLimit,
      keyword,
      mode === 'category' ? categoryMeta?.name : undefined,
    );
    const stats = computeTrendStats(snapshotBooks);

    return {
      books: snapshotBooks,
      fetchedAt: new Date().toISOString(),
      source: 'offline-snapshot',
      apiEndpoint,
      mode,
      hasMore: false,
      nextOffset: offset,
      categoryStats: stats.categoryStats,
      tagStats: stats.tagStats,
      warning: `实时接口抓取受限（${reason}），已自动切换至内置番茄热门趋势快照，离线同样可拆书与融书。`,
    };
  }
}
