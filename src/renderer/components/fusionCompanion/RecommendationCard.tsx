import type { ReactElement } from 'react';
import { CheckCircle2, CheckSquare, Flame, Square, Star } from 'lucide-react';
import type { FusionRecommendationItem } from '@shared/types';
import { getKindBadgeStyle } from './helpers';

export interface RecommendationCardProps {
  readonly item: FusionRecommendationItem;
  readonly selected: boolean;
  readonly alreadyInLib: boolean;
  readonly submitting: boolean;
  readonly onToggle: (bookId: string) => void;
}

export function RecommendationCard({
  item,
  selected,
  alreadyInLib,
  submitting,
  onToggle,
}: RecommendationCardProps): ReactElement {
  return (
    <div
      key={item.book.bookId}
      role="button"
      tabIndex={0}
      onClick={() => !submitting && onToggle(item.book.bookId)}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !submitting) {
          e.preventDefault();
          onToggle(item.book.bookId);
        }
      }}
      className={`p-4 rounded-xl border text-left cursor-pointer transition-all space-y-2.5 ${
        selected
          ? 'bg-accent/10 border-accent shadow-sm ring-1 ring-accent/25'
          : 'bg-surface border-border hover:border-slate-500'
      }`}
    >
      {/* Card Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div className="mt-0.5 shrink-0">
            {selected ? (
              <CheckSquare className="w-4 h-4 text-accent" />
            ) : (
              <Square className="w-4 h-4 text-slate-500" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-sm font-semibold text-slate-100 truncate">
                {item.book.title}
              </h3>
              {alreadyInLib && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  已入库
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-0.5">
              <span>{item.book.author}</span>
              <span>·</span>
              <span className="text-cyber">{item.book.category}</span>
              <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-amber-300">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                {item.book.score.toFixed(1)}
              </span>
              <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-orange-200">
                <Flame className="w-3 h-3 text-accent" />
                {item.book.readCountText}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          <span className="px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-bold bg-accent/15 text-accent border border-accent/35">
            契合 {item.matchScore}%
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${getKindBadgeStyle(item.matchKind)}`}
          >
            {item.matchLabel}
          </span>
        </div>
      </div>

      {/* Fusion Reason */}
      <p className="text-xs leading-relaxed text-slate-200 bg-panel/75 border border-border/80 rounded-lg px-2.5 py-2">
        <span className="text-accent font-semibold">融书理由：</span>
        {item.reason}
      </p>

      {/* Shared Traits + Abstract */}
      {item.sharedTraits.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {item.sharedTraits.map((trait) => (
            <span
              key={`${item.book.bookId}-${trait}`}
              className="px-1.5 py-0.5 rounded text-[10px] bg-cyber/10 text-cyber border border-cyber/25"
            >
              共鸣：{trait}
            </span>
          ))}
        </div>
      )}

      <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
        {item.book.abstract}
      </p>
    </div>
  );
}
