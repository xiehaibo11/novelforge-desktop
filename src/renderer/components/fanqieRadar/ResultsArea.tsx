import type { ReactElement } from 'react';
import type { FanqieBatchResponse, FanqieBook, FanqieFetchResponse } from '@shared/types';
import { Flame, Loader2, Radar, RefreshCw } from 'lucide-react';
import { BookResultCard } from './BookResultCard';
import type { RadarMode, SetState } from './types';

export interface ResultsAreaProps {
  readonly radarMode: RadarMode;
  readonly loadingMore: boolean;
  readonly deconstructingIds: string[];
  readonly setKeyword: SetState<string>;
  readonly setTrendFilter: SetState<string>;
  readonly setActiveDirectoryBook: SetState<FanqieBook | null>;
  readonly setCompanionSeedBook: SetState<FanqieBook | null>;
  readonly handleSingleRefresh: () => void;
  readonly handleLoadNextPage: () => void;
  readonly plannedBatchApiCount: number;
  readonly handleRunBatchFetch: (forceRefresh: boolean) => Promise<void>;
  readonly handleDeconstructBook: (book: FanqieBook) => Promise<unknown>;
  readonly deconstructedIdSet: Set<string>;
  readonly visibleBooks: FanqieBook[];
  readonly busy: boolean;
  readonly cachedResponse: FanqieFetchResponse | null;
  readonly cachedBatchResponse: FanqieBatchResponse | null;
  readonly onJumpToFusion: () => void;
  readonly selectedBookIdSet: Set<string>;
  readonly handleToggleSelectBook: (bookId: string) => void;
}

export function ResultsArea({
  radarMode,
  loadingMore,
  deconstructingIds,
  setKeyword,
  setTrendFilter,
  setActiveDirectoryBook,
  setCompanionSeedBook,
  handleSingleRefresh,
  handleLoadNextPage,
  plannedBatchApiCount,
  handleRunBatchFetch,
  handleDeconstructBook,
  deconstructedIdSet,
  visibleBooks,
  busy,
  cachedResponse,
  cachedBatchResponse,
  onJumpToFusion,
  selectedBookIdSet,
  handleToggleSelectBook,
}: ResultsAreaProps): ReactElement {
  return (
    <>
      {busy && visibleBooks.length === 0 ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="p-5 rounded-2xl bg-surface border border-border animate-pulse space-y-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-panel" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-2/3 rounded bg-panel" />
                  <div className="h-3 w-1/3 rounded bg-panel/70" />
                </div>
              </div>
              <div className="h-10 w-full rounded bg-panel/60" />
              <div className="flex gap-2">
                <div className="h-5 w-14 rounded bg-panel/70" />
                <div className="h-5 w-14 rounded bg-panel/70" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleBooks.length === 0 ? (
        <div className="py-16 text-center rounded-2xl border border-dashed border-border bg-surface/50 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-panel border border-border mx-auto flex items-center justify-center">
            <Flame className="w-6 h-6 text-slate-500" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-200">
              {radarMode === 'batch' && !cachedBatchResponse
                ? '尚未执行全公开 API 批量聚合'
                : '未匹配到符合条件的热榜作品'}
            </p>
            <p className="text-xs text-slate-400">
              {radarMode === 'batch' && !cachedBatchResponse
                ? '在上方勾选需要采集的榜单与题材分类，点击「一键抓取全部已选 API」即可批量汇总。'
                : '可以清空筛选关键词重新抓取，或直接导入本地 TXT 样本进行拆书分析。'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            {radarMode === 'batch' ? (
              <button
                type="button"
                onClick={() => void handleRunBatchFetch(false)}
                disabled={plannedBatchApiCount === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-accent text-white hover:bg-orange-500 disabled:opacity-50"
              >
                <Radar className="w-3.5 h-3.5" />
                立即开始全公开 API 抓取
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setKeyword('');
                  setTrendFilter('');
                  handleSingleRefresh();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-accent text-white hover:bg-orange-500"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                重置筛选并抓取
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {visibleBooks.map((book) => (
              <BookResultCard
                key={book.bookId}
                book={book}
                deconstructingIds={deconstructingIds}
                setActiveDirectoryBook={setActiveDirectoryBook}
                setCompanionSeedBook={setCompanionSeedBook}
                handleDeconstructBook={handleDeconstructBook}
                deconstructedIdSet={deconstructedIdSet}
                onJumpToFusion={onJumpToFusion}
                selectedBookIdSet={selectedBookIdSet}
                handleToggleSelectBook={handleToggleSelectBook}
              />
            ))}
          </div>

          {/* Load Next Page CTA for single-API paginated modes */}
          {radarMode !== 'batch' && cachedResponse?.hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleLoadNextPage}
                disabled={loadingMore}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-panel hover:bg-surface text-cyber border border-cyber/35 transition-colors disabled:opacity-50"
              >
                {loadingMore ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                {loadingMore
                  ? '正在拉取下一页…'
                  : `加载下一页（当前偏移 offset=${cachedResponse.nextOffset ?? visibleBooks.length}）`}
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
