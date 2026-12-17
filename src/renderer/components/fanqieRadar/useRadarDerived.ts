import { useMemo } from 'react';
import { FANQIE_CATEGORIES } from '@shared/constants';
import type { DeconstructedBook, FanqieBatchResponse, FanqieBook, FanqieCategoryItem, FanqieFetchResponse, FanqieTrendStat } from '@shared/types';
import { buildMarketInsights } from './marketInsights';
import type { MarketInsightSummary, RadarViewState } from './types';

export interface RadarDerived {
  readonly deconstructedIdSet: Set<string>;
  readonly rawBooks: FanqieBook[];
  readonly activeCategoryStats: FanqieTrendStat[];
  readonly activeTagStats: FanqieTrendStat[];
  readonly visibleBooks: FanqieBook[];
  readonly busy: boolean;
  readonly visibleCategoriesForTab: FanqieCategoryItem[];
  readonly marketInsights: MarketInsightSummary | null;
}

interface UseUseRadarDerivedParams {
  readonly state: RadarViewState;
  readonly deconstructedBooks: DeconstructedBook[];
  readonly cachedResponse: FanqieFetchResponse | null;
  readonly cachedBatchResponse: FanqieBatchResponse | null;
}

export function useRadarDerived({ state, deconstructedBooks, cachedResponse, cachedBatchResponse }: UseUseRadarDerivedParams): RadarDerived {
  const { radarMode, categoryGender, keyword, trendFilter, loading, batchLoading } = state;
  const deconstructedIdSet = useMemo(
    () => new Set(deconstructedBooks.map((item) => item.bookId)),
    [deconstructedBooks],
  );

  const rawBooks: FanqieBook[] =
    radarMode === 'batch' ? cachedBatchResponse?.books ?? [] : cachedResponse?.books ?? [];
  const activeCategoryStats: FanqieTrendStat[] =
    radarMode === 'batch'
      ? cachedBatchResponse?.categoryStats ?? []
      : cachedResponse?.categoryStats ?? [];
  const activeTagStats: FanqieTrendStat[] =
    radarMode === 'batch'
      ? cachedBatchResponse?.tagStats ?? []
      : cachedResponse?.tagStats ?? [];

  const visibleBooks = useMemo(() => {
    const kw = radarMode === 'search' ? '' : keyword.trim().toLowerCase();
    const tf = trendFilter.trim().toLowerCase();
    return rawBooks.filter((book) => {
      if (tf.length > 0) {
        const hitTrend =
          book.category.toLowerCase().includes(tf) ||
          book.tags.some((t) => t.toLowerCase().includes(tf));
        if (!hitTrend) {
          return false;
        }
      }
      if (kw.length > 0) {
        const hay = `${book.title} ${book.author} ${book.category} ${book.tags.join(' ')} ${book.abstract}`.toLowerCase();
        return kw.split(/\s+/).every((tok) => hay.includes(tok));
      }
      return true;
    });
  }, [keyword, radarMode, rawBooks, trendFilter]);

  const busy = loading || batchLoading;
  const visibleCategoriesForTab = FANQIE_CATEGORIES.filter((c) => c.channel === categoryGender);
  const marketInsights = useMemo(() => buildMarketInsights(visibleBooks), [visibleBooks]);

  return {
    deconstructedIdSet,
    rawBooks,
    activeCategoryStats,
    activeTagStats,
    visibleBooks,
    busy,
    visibleCategoriesForTab,
    marketInsights,
  };
}
