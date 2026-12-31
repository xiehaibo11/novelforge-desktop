import type { ReactElement } from 'react';
import { AlertTriangle, ShieldAlert, ShieldCheck, WifiOff } from 'lucide-react';
import type { TitleUniquenessReport } from '@shared/types';
import { Badge } from './ui/Badge';
import { cn } from './ui/cn';
import { Spinner } from './ui/Spinner';

export interface TitleUniquenessBadgeProps {
  readonly report?: TitleUniquenessReport;
  readonly checking?: boolean;
  readonly showDetails?: boolean;
}

/** 书名查重结果的小标签；showDetails 时在下面列出撞名的书 */
export function TitleUniquenessBadge({
  report,
  checking = false,
  showDetails = true,
}: TitleUniquenessBadgeProps): ReactElement | null {
  if (checking) {
    return (
      <Badge tone="cyber" size="sm">
        <Spinner className="w-3 h-3" />
        全网查重中…
      </Badge>
    );
  }

  if (!report) {
    return null;
  }

  const badge = (() => {
    if (report.status === 'unique' && !report.checkedSources.some((s) => s.source === 'fanqie' && s.ok)) {
      return <span title={report.summary} className="text-xs text-warning">番茄待复查</span>;
    }
    if (report.status === 'unique') {
      return (
        <Badge tone="success" size="sm" title={report.summary} className="font-semibold">
          <ShieldCheck className="w-3 h-3" />
          暂未发现重名
        </Badge>
      );
    }
    if (report.status === 'duplicate') {
      return (
        <Badge tone="danger" size="sm" title={report.summary} className="font-semibold">
          <ShieldAlert className="w-3 h-3" />
          全网已重名（不可用）
        </Badge>
      );
    }
    if (report.status === 'similar') {
      return (
        <Badge tone="warning" size="sm" title={report.summary} className="font-semibold">
          <AlertTriangle className="w-3 h-3" />
          疑似撞名 <span className="font-mono tabular-nums">{report.maxSimilarity}%</span>
        </Badge>
      );
    }
    return (
      <Badge size="sm" title={report.summary} className="bg-panel text-slate-400">
        <WifiOff className="w-3 h-3" />
        番茄待复查
      </Badge>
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
          className={cn(
            'p-2 rounded-lg border text-[11px] space-y-1',
            report.status === 'duplicate'
              ? 'bg-danger/10 border-danger/30 text-danger'
              : 'bg-warning/10 border-warning/30 text-warning',
          )}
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
