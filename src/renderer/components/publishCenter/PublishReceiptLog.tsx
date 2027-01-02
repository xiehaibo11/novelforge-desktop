import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { ReactElement } from 'react';
import type { PublishChapterItemResult } from '@shared/types';
import { Badge } from '../ui/Badge';

export interface PublishReceiptLogProps {
  readonly lastPublishResults: PublishChapterItemResult[];
}

export function PublishReceiptLog({ lastPublishResults }: PublishReceiptLogProps): ReactElement {
  return (
    <div className="p-4 rounded-2xl bg-surface border border-border space-y-2.5">
      <h3 className="text-xs font-semibold text-slate-200">
        本次一键发布回执（{lastPublishResults.length} 章）
      </h3>
      <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-1">
        {lastPublishResults.map((item) => (
          <div
            key={`${item.chapterId}-${item.publishedAt}`}
            className={`px-3 py-2 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
              item.ok ? 'bg-success/10 border-success/35 text-slate-100' : 'bg-danger/10 border-danger/35 text-slate-100'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {item.ok ? (
                <CheckCircle2 aria-hidden className="w-4 h-4 text-success shrink-0" />
              ) : (
                <AlertTriangle aria-hidden className="w-4 h-4 text-danger shrink-0" />
              )}
              <span className="font-semibold truncate">{item.title}</span>
              <span className="opacity-85">{item.message}</span>
            </div>
            {item.remoteUrl && (
              <Badge tone="cyber" size="sm" className="max-w-[280px] truncate font-mono font-normal">
                {item.remoteUrl}
              </Badge>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
