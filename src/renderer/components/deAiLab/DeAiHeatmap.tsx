import type { ReactElement } from 'react';
import type { AiDetectionReport } from '@shared/types';
import { Badge } from '../ui/Badge';
import { cn } from '../ui/cn';
import { getRiskMeta, getSentenceCardClass } from './deAiLabFormat';

export interface DeAiHeatmapProps {
  readonly sentences: AiDetectionReport['sentences'];
}

export function DeAiHeatmap({ sentences }: DeAiHeatmapProps): ReactElement {
  return (
    <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
      {sentences.map((issue) => {
        const issueRisk = getRiskMeta(issue.level);
        return (
          <div
            key={`${issue.index}-${issue.text.slice(0, 12)}`}
            className={cn('p-3.5 rounded-xl border space-y-2', getSentenceCardClass(issue.level))}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm text-slate-100 leading-relaxed flex-1">
                <span className="inline-block mr-2 font-mono tabular-nums text-[11px] text-slate-400">#{issue.index + 1}</span>
                {issue.text}
              </p>
              <Badge tone={issueRisk.tone} size="sm" className="font-mono tabular-nums font-semibold">
                {Math.round(issue.riskScore)} 分
              </Badge>
            </div>

            {(issue.matchedCliches.length > 0 || issue.reasons.length > 0) && (
              <div className="flex flex-wrap gap-1.5">
                {/* 原因是 AI 写的整句话，可能很长，要允许折行 */}
                {issue.matchedCliches.map((cliche) => (
                  <Badge key={`${issue.index}-cliche-${cliche}`} tone="danger" size="sm" className="shrink font-normal">
                    套话：{cliche}
                  </Badge>
                ))}
                {issue.reasons.map((reason) => (
                  <Badge key={`${issue.index}-reason-${reason}`} size="sm" className="shrink font-normal">
                    {reason}
                  </Badge>
                ))}
              </div>
            )}

            {issue.suggestion && (
              <p className="text-xs text-slate-200 bg-canvas/60 px-2.5 py-1.5 rounded-lg border border-border/60">
                <span className="text-cyber-ink font-semibold">改写建议：</span>
                {issue.suggestion}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
