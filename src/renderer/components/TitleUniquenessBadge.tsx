import type { ReactElement } from 'react';
import {
  AlertTriangle,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import type { TitleUniquenessReport } from '@shared/types';

export interface TitleUniquenessBadgeProps {
  report?: TitleUniquenessReport;
  checking?: boolean;
  showDetails?: boolean;
}

export function TitleUniquenessBadge({
  report,
  checking = false,
  showDetails = true,
}: TitleUniquenessBadgeProps): ReactElement | null {
  if (checking) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-cyber/10 text-cyber border border-cyber/30">
        <Loader2 className="w-3 h-3 animate-spin" />
        全网查重中…
      </span>
    );
  }

  if (!report) {
    return null;
  }

  const badge = (() => {
    if (report.status === 'unique' && !report.checkedSources.some((s) => s.source === 'fanqie' && s.ok)) {
      return <span title={report.summary} className="text-xs text-amber-300">番茄待复查</span>;
    }
    if (report.status === 'unique') {
      return (
        <span
          title={report.summary}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35"
        >
          <ShieldCheck className="w-3 h-3" />
          暂未发现重名
        </span>
      );
    }
    if (report.status === 'duplicate') {
      return (
        <span
          title={report.summary}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/40"
        >
          <ShieldAlert className="w-3 h-3" />
          全网已重名（不可用）
        </span>
      );
    }
    if (report.status === 'similar') {
      return (
        <span
          title={report.summary}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/40"
        >
          <AlertTriangle className="w-3 h-3" />
          疑似撞名 <span className="font-mono tabular-nums">{report.maxSimilarity}%</span>
        </span>
      );
    }
    return (
      <span
        title={report.summary}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-panel text-slate-400 border border-border"
      >
        <WifiOff className="w-3 h-3" />
        番茄待复查
      </span>
    );
  })();

  if (!showDetails) {
    return badge;
  }

  const conflicts = [...report.exactMatches, ...report.similarMatches].slice(0, 3);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">{badge}</div>

      {conflicts.length > 0 && (
        <div
          className={`p-2 rounded-lg border text-[11px] space-y-1 ${
            report.status === 'duplicate'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
          }`}
        >
          {conflicts.map((hit, idx) => (
            <div
              key={`${hit.source}-${hit.matchedTitle}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <span className="truncate">
                <strong className="font-semibold">[{hit.sourceLabel}]</strong> 《{hit.matchedTitle}》
                {hit.author ? ` · ${hit.author}` : ''}
                {hit.category ? `（${hit.category}）` : ''}
              </span>
              <span className="font-mono tabular-nums shrink-0 opacity-90">
                {hit.matchType === 'exact' ? '完全重名' : `相似 ${hit.similarity}%`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
