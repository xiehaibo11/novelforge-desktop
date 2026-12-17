import type { ReactElement } from 'react';
import { RefreshCw } from 'lucide-react';
import type { FusionRecommendResponse } from '@shared/types';
import type { KindFilter } from './helpers';

export interface FusionCompanionToolbarProps {
  readonly kindFilter: KindFilter;
  readonly kindCounts: Readonly<Record<KindFilter, number>>;
  readonly response: FusionRecommendResponse | null;
  readonly loading: boolean;
  readonly submitting: boolean;
  readonly onKindFilterChange: (value: KindFilter) => void;
  readonly onReload: () => void;
}

export function FusionCompanionToolbar({
  kindFilter,
  kindCounts,
  response,
  loading,
  submitting,
  onKindFilterChange,
  onReload,
}: FusionCompanionToolbarProps): ReactElement {
  return (
    <>
      {/* Filter & Extracted Traits Toolbar */}
      <div className="px-5 py-3 border-b border-border bg-panel/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `全部推荐 (${kindCounts.all})` },
              { id: 'same-genre', label: `同类强强 (${kindCounts['same-genre']})` },
              { id: 'tag-synergy', label: `卖点互补 (${kindCounts['tag-synergy']})` },
              { id: 'cross-genre', label: `跨界破圈 (${kindCounts['cross-genre']})` },
            ] as const
          ).map((tab) => {
            const active = kindFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onKindFilterChange(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-accent text-white border-accent'
                    : 'bg-surface text-slate-300 border-border hover:border-slate-500'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
  
        <div className="flex items-center gap-2">
          {response && response.extractedKeywords.length > 0 && (
            <div className="hidden md:flex items-center gap-1 text-[11px] text-slate-400">
              <span>匹配基因：</span>
              {response.extractedKeywords.slice(0, 4).map((kw) => (
                <span
                  key={kw}
                  className="px-1.5 py-0.5 rounded bg-surface border border-border text-slate-300"
                >
                  {kw}
                </span>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={onReload}
            disabled={loading || submitting}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-surface hover:bg-canvas text-slate-300 border border-border transition-colors disabled:opacity-45"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-accent' : ''}`} />
            重新匹配
          </button>
        </div>
      </div>
    </>
  );
}
