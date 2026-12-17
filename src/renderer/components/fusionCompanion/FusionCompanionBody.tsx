import type { ReactElement } from 'react';
import { AlertCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import type {
  DeconstructedBook,
  FusionRecommendResponse,
  FusionRecommendationItem,
} from '@shared/types';
import { RecommendationCard } from './RecommendationCard';

export interface FusionCompanionBodyProps {
  readonly loading: boolean;
  readonly errorMsg: string | null;
  readonly response: FusionRecommendResponse | null;
  readonly visibleRecommendations: readonly FusionRecommendationItem[];
  readonly selectedBookIds: readonly string[];
  readonly submitting: boolean;
  readonly deconstructedByBookId: ReadonlyMap<string, DeconstructedBook>;
  readonly onToggle: (bookId: string) => void;
  readonly onReload: () => void;
  readonly onShowAll: () => void;
}

export function FusionCompanionBody({
  loading,
  errorMsg,
  response,
  visibleRecommendations,
  selectedBookIds,
  submitting,
  deconstructedByBookId,
  onToggle,
  onReload,
  onShowAll,
}: FusionCompanionBodyProps): ReactElement {
  return (
    <>
      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-5 bg-canvas/50 space-y-3">
        {response?.warning && (
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{response.warning}</span>
          </div>
        )}
  
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-surface border border-border animate-pulse space-y-2.5"
              >
                <div className="h-4 w-3/4 rounded bg-panel" />
                <div className="h-3 w-1/2 rounded bg-panel" />
                <div className="h-10 w-full rounded bg-panel/70" />
              </div>
            ))}
          </div>
        ) : errorMsg ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 mx-auto flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-rose-400" />
            </div>
            <p className="text-sm font-semibold text-slate-100">智能推荐拉取失败</p>
            <p className="text-xs text-slate-400">{errorMsg}</p>
            <button
              type="button"
              onClick={onReload}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              重试推荐
            </button>
          </div>
        ) : visibleRecommendations.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <p className="text-sm font-medium text-slate-200">该分类下暂无推荐书目</p>
            <button
              type="button"
              onClick={onShowAll}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-panel text-accent border border-border"
            >
              查看全部推荐
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleRecommendations.map((item) => {
              const selected = selectedBookIds.includes(item.book.bookId);
              const alreadyInLib =
                item.alreadyDeconstructed || deconstructedByBookId.has(item.book.bookId);
              return (
                <RecommendationCard
                  key={item.book.bookId}
                  item={item}
                  selected={selected}
                  alreadyInLib={alreadyInLib}
                  submitting={submitting}
                  onToggle={onToggle}
                />
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
