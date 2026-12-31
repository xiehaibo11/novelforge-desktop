import type { ReactElement } from 'react';
import { CheckCircle2, CheckSquare, Flame, Square, Star } from 'lucide-react';
import type { FusionRecommendationItem } from '@shared/types';
import { Badge } from '../ui/Badge';
import { cn, FOCUS_RING } from '../ui/cn';
import { isEnterKey } from '../ui/keyboard';
import { getKindBadgeTone } from './helpers';

export interface RecommendationCardProps {
  readonly item: FusionRecommendationItem;
  readonly selected: boolean;
  readonly alreadyInLib: boolean;
  readonly submitting: boolean;
  readonly onToggle: (bookId: string) => void;
}

/** 一本推荐搭档书的卡片，整张可点选 */
export function RecommendationCard({
  item,
  selected,
  alreadyInLib,
  submitting,
  onToggle,
}: RecommendationCardProps): ReactElement {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={() => !submitting && onToggle(item.book.bookId)}
      onKeyDown={(e) => {
        if ((isEnterKey(e) || e.key === ' ') && !submitting) {
          e.preventDefault();
          onToggle(item.book.bookId);
        }
      }}
      className={cn(
        'p-4 rounded-xl border text-left cursor-pointer transition-all space-y-2.5',
        selected ? 'bg-accent/10 border-accent shadow-sm ring-1 ring-accent/25' : 'bg-surface border-border hover:border-slate-500',
        // 列表会滚动，外扩的焦点环会被裁掉，改画在里面
        FOCUS_RING,
        'focus-visible:ring-inset focus-visible:ring-offset-0',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div className="mt-0.5 shrink-0">
            {selected ? <CheckSquare className="w-4 h-4 text-accent-ink" /> : <Square className="w-4 h-4 text-slate-500" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-sm font-semibold text-slate-100 truncate">{item.book.title}</h3>
              {alreadyInLib && (
                <Badge tone="success" className="gap-0.5">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  已入库
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-0.5">
              <span>{item.book.author}</span>
              <span>·</span>
              <span className="text-cyber-ink">{item.book.category}</span>
              <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-warning">
                <Star className="w-3 h-3 fill-current" />
                {item.book.score.toFixed(1)}
              </span>
              <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-accent-ink">
                <Flame className="w-3 h-3" />
                {item.book.readCountText}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          <Badge tone="accent" size="sm" className="font-mono tabular-nums font-bold">
            契合 {item.matchScore}%
          </Badge>
          <Badge tone={getKindBadgeTone(item.matchKind)}>{item.matchLabel}</Badge>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-slate-200 bg-panel/75 border border-border/80 rounded-lg px-2.5 py-2">
        <span className="text-accent-ink font-semibold">融书理由：</span>
        {item.reason}
      </p>

      {item.sharedTraits.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {item.sharedTraits.map((trait) => (
            <Badge key={`${item.book.bookId}-${trait}`} tone="cyber" className="shrink">
              共鸣：{trait}
            </Badge>
          ))}
        </div>
      )}

      <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">{item.book.abstract}</p>
    </div>
  );
}
