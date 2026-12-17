import { useCallback, useEffect } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { FanqieBatchResponse, FanqieFetchResponse } from '@shared/types';
import { computeLocalTrendStats } from './marketInsights';
import type { FanqieSingleFetch, FanqieSingleFetchOptions, RadarNotify, RadarViewState } from './types';

interface UseUseFanqieFetchParams {
  readonly state: RadarViewState;
  readonly api: DesktopApi;
  readonly cachedResponse: FanqieFetchResponse | null;
  readonly cachedBatchResponse: FanqieBatchResponse | null;
  readonly onNotify: RadarNotify;
  readonly onResponseChange: (response: FanqieFetchResponse) => void;
}

export function useFanqieFetch({ state, api, cachedResponse, cachedBatchResponse, onNotify, onResponseChange }: UseUseFanqieFetchParams): FanqieSingleFetch {
  const { isMountedRef, requestSeqRef, setLoading, setLoadingMore, setFetchError } = state;
  const fetchSingleMode = useCallback(
    async (opts: FanqieSingleFetchOptions): Promise<void> => {
      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;
      if (opts.append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setFetchError(null);

      try {
        const res = await api.fetchFanqieRanking({
          mode: opts.mode,
          channel: opts.channel,
          rankType: opts.rankType,
          categoryId: opts.mode === 'category' ? opts.categoryId : undefined,
          limit: 30,
          offset: opts.offset,
          pages: opts.append ? 1 : opts.pages,
          // 仅搜书模式向远端透传关键词；榜单与分类拉取全量由前端实时过滤，避免清空搜索后数据缺失
          keyword: opts.mode === 'search' ? opts.keyword.trim() || undefined : undefined,
          forceRefresh: opts.forceRefresh,
        });
        if (!isMountedRef.current || requestSeqRef.current !== seq) {
          return;
        }
        if (res.ok) {
          if (opts.append && cachedResponse) {
            const seen = new Set(cachedResponse.books.map((b) => b.bookId));
            const appended = [...cachedResponse.books];
            let added = 0;
            for (const book of res.data.books) {
              if (!seen.has(book.bookId)) {
                seen.add(book.bookId);
                appended.push({ ...book, rankPosition: appended.length + 1 });
                added += 1;
              }
            }
            const recomputedStats = computeLocalTrendStats(appended);
            onResponseChange({
              ...res.data,
              books: appended,
              categoryStats: recomputedStats.categoryStats,
              tagStats: recomputedStats.tagStats,
            });
            onNotify(
              added > 0 ? `已追加加载 ${added} 本新书（当前共 ${appended.length} 本）` : '当前已是最后一页，无更多新书',
              'info',
            );
          } else {
            onResponseChange(res.data);
            if (opts.forceRefresh) {
              onNotify(`抓取完成，共获取 ${res.data.books.length} 本公开书目`, 'success');
            }
          }
        } else {
          setFetchError(res.error.message);
          onNotify(`抓取失败：${res.error.message}`, 'error');
        }
      } catch (err: unknown) {
        if (!isMountedRef.current || requestSeqRef.current !== seq) {
          return;
        }
        const message = err instanceof Error ? err.message : '请求番茄公开接口异常';
        setFetchError(message);
        onNotify(message, 'error');
      } finally {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [api, cachedResponse, onNotify, onResponseChange],
  );

  useEffect(() => {
    isMountedRef.current = true;
    if (!cachedResponse && !cachedBatchResponse) {
      void fetchSingleMode({
        mode: 'ranking',
        channel: 'male',
        rankType: 'read',
        categoryId: '257',
        keyword: '',
        pages: 1,
        offset: 0,
        forceRefresh: false,
      });
    }
    return () => {
      isMountedRef.current = false;
    };
    // Initial auto-fetch only when no cached response exists
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return fetchSingleMode;
}
