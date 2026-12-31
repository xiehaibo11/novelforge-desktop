import type { ReactElement } from 'react';
import { AlertCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import type {
  DeconstructedBook,
  FusionRecommendResponse,
  FusionRecommendationItem,
} from '@shared/types';
import { Button } from '../ui/Button';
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

/** 推荐书目列表区：加载中、失败、空、有结果四种状态 */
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
    <div className="flex-1 min-h-0 overflow-y-auto -mx-5 p-5 border-y border-border bg-canvas/50 space-y-3">
      {response?.warning && (
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-warning/10 border border-warning/30 text-xs text-warning">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{response.warning}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="p-4 rounded-xl bg-surface border border-border animate-pulse space-y-2.5">
              <div className="h-4 w-3/4 rounded bg-panel" />
              <div className="h-3 w-1/2 rounded bg-panel" />
              <div className="h-10 w-full rounded bg-panel/70" />
            </div>
          ))}
        </div>
      ) : errorMsg ? (
        <div className="py-12 text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-danger/15 border border-danger/30 mx-auto flex items-center justify-center">
            <AlertCircle className="w-5 h-5 text-danger" />
          </div>
          <p className="text-sm font-semibold text-slate-100">智能推荐拉取失败</p>
          <p className="text-xs text-slate-400">{errorMsg}</p>
          <Button variant="primary" size="md" onClick={onReload} className="px-4">
            <RefreshCw className="w-3.5 h-3.5" />
            重试推荐
          </Button>
        </div>
      ) : visibleRecommendations.length === 0 ? (
        <div className="py-12 text-center space-y-2">
          <p className="text-sm font-medium text-slate-200">该分类下暂无推荐书目</p>
          <Button onClick={onShowAll} className="font-semibold text-accent-ink">
            查看全部推荐
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visibleRecommendations.map((item) => (
            <RecommendationCard
              key={item.book.bookId}
              item={item}
              selected={selectedBookIds.includes(item.book.bookId)}
              alreadyInLib={item.alreadyDeconstructed || deconstructedByBookId.has(item.book.bookId)}
              submitting={submitting}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}
