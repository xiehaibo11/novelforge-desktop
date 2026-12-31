import type { ReactElement } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import type { MarketInsightSummary, SetState } from './types';

export interface MarketInsightsPanelProps {
  readonly marketInsights: MarketInsightSummary;
  readonly showInsights: boolean;
  readonly setShowInsights: SetState<boolean>;
  readonly creatingFromTrend: boolean;
  readonly handleLaunchProjectFromTrend: () => Promise<void>;
}

/** 爆款选品洞察：均分、高分数量、连载占比，以及展开后的题材模式卡片 */
export function MarketInsightsPanel({
  marketInsights,
  showInsights,
  setShowInsights,
  creatingFromTrend,
  handleLaunchProjectFromTrend,
}: MarketInsightsPanelProps): ReactElement {
  return (
    <div className="pt-2.5 border-t border-border/60 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="link" size="xs" className="inline-flex items-center gap-1.5 font-semibold text-cyber hover:underline" onClick={() => setShowInsights((prev) => !prev)}>
            <Sparkles className="w-3.5 h-3.5" />
            {showInsights ? '收起爆款选品洞察' : '展开爆款选品洞察'}
          </Button>
          <span className="font-mono tabular-nums text-slate-400">
            均分 <strong className="text-warning">{marketInsights.avgScore}</strong> · ≥9.3 高分{' '}
            <strong className="text-success">{marketInsights.highScoreCount}</strong> 本 · 连载占比{' '}
            <strong className="text-slate-200">{marketInsights.ongoingPct}%</strong>
          </span>
        </div>

        <Button variant="tinted" tone="cyber" size="xs" onClick={() => void handleLaunchProjectFromTrend()} disabled={creatingFromTrend} className="px-3 py-1">
          {creatingFromTrend ? <Spinner className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
          拆解榜首对标书去融书
        </Button>
      </div>

      {showInsights && marketInsights.topPatterns.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-2">
          {marketInsights.topPatterns.map((pat) => (
            <div key={pat.label} className="p-2.5 rounded-lg bg-panel/75 border border-border/80 space-y-1 text-[11px]">
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-slate-200 truncate">{pat.label}</span>
                <span className="font-mono tabular-nums text-accent font-bold shrink-0">{pat.count}本</span>
              </div>
              <p className="text-slate-400 truncate" title={pat.sampleTitle}>
                例：{pat.sampleTitle}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
