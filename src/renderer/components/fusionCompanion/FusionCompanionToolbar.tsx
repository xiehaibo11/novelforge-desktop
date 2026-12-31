import type { ReactElement } from 'react';
import { RefreshCw } from 'lucide-react';
import type { FusionRecommendResponse } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Spinner } from '../ui/Spinner';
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

/** 推荐类型筛选、匹配到的关键词和「重新匹配」 */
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
    <div className="-mx-5 px-5 py-3 border-t border-border bg-panel/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
      <SegmentedControl
        aria-label="推荐类型"
        size="xs"
        value={kindFilter}
        onValueChange={onKindFilterChange}
        className="flex-wrap bg-surface"
        options={[
          { value: 'all', label: `全部推荐 (${kindCounts.all})` },
          { value: 'same-genre', label: `同类强强 (${kindCounts['same-genre']})` },
          { value: 'tag-synergy', label: `卖点互补 (${kindCounts['tag-synergy']})` },
          { value: 'cross-genre', label: `跨界破圈 (${kindCounts['cross-genre']})` },
        ]}
      />

      <div className="flex items-center gap-2">
        {response && response.extractedKeywords.length > 0 && (
          <div className="hidden md:flex items-center gap-1 text-[11px] text-slate-400">
            <span>匹配基因：</span>
            {response.extractedKeywords.slice(0, 4).map((kw) => (
              <Badge key={kw} className="text-[11px] font-normal">
                {kw}
              </Badge>
            ))}
          </div>
        )}
        <Button size="xs" onClick={onReload} disabled={loading || submitting} className="gap-1 text-xs bg-surface">
          {loading ? <Spinner className="text-accent-ink" /> : <RefreshCw className="w-3.5 h-3.5" />}
          重新匹配
        </Button>
      </div>
    </div>
  );
}
