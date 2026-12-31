import type { ReactElement } from 'react';
import { ArrowDownRight, ArrowRight, Shield, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { AiDetectionReport, DeAiResult } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Progress } from '../ui/Progress';
import { cn } from '../ui/cn';
import { getRiskMeta } from './deAiLabFormat';
import type { MetricCardItem, RiskTone } from './deAiLabFormat';

const TONE_TEXT: Record<RiskTone, string> = {
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

export interface DeAiScorePanelProps {
  readonly activeReport: AiDetectionReport;
  readonly riskMeta: ReturnType<typeof getRiskMeta>;
  readonly rewriteResult: DeAiResult | null;
  readonly metricCards: MetricCardItem[];
  readonly wordDeltaPct: number | null;
}

/** 总分、风险等级、六项指标和主要问题 */
export function DeAiScorePanel({
  activeReport,
  riskMeta,
  rewriteResult,
  metricCards,
  wordDeltaPct,
}: DeAiScorePanelProps): ReactElement {
  const delta = rewriteResult?.scoreDelta ?? 0;
  return (
    <div className="p-4 rounded-2xl bg-panel/75 border border-border space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-baseline gap-1.5">
            <span className={cn('text-4xl font-bold font-mono tabular-nums tracking-tight', TONE_TEXT[riskMeta.tone])}>
              {Math.round(activeReport.overallScore)}
            </span>
            <span className="text-xs font-mono text-slate-500">/ 100</span>
          </div>

          <div className="space-y-1">
            <Badge tone={riskMeta.tone} size="md" pill className="font-semibold">
              {activeReport.riskLevel === 'low' ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : activeReport.riskLevel === 'medium' ? (
                <Shield className="w-3.5 h-3.5" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5" />
              )}
              {riskMeta.label}
            </Badge>
            <p className="text-xs font-mono tabular-nums text-slate-400">
              共分析 {activeReport.charCount} 字 · {activeReport.sentenceCount} 句
            </p>
          </div>
        </div>

        {/* 改写完成后：改前分数 → 改后分数 */}
        {rewriteResult && (
          <div className="flex flex-col items-end gap-1">
            <div
              className={cn(
                'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono tabular-nums text-sm font-bold',
                delta < 0
                  ? 'bg-success/15 border-success/40'
                  : delta > 0
                    ? 'bg-warning/15 border-warning/40'
                    : 'bg-surface border-border',
              )}
            >
              <span className="text-slate-400">{Math.round(rewriteResult.beforeReport.overallScore)}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
              <span className={delta <= 0 ? 'text-success' : 'text-warning'}>
                {Math.round(rewriteResult.afterReport.overallScore)}
              </span>
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 text-xs px-1.5 py-0.5 rounded-md',
                  delta < 0 ? 'bg-success/20 text-success' : delta > 0 ? 'bg-warning/20 text-warning' : 'bg-panel text-slate-300',
                )}
              >
                {delta < 0 && <ArrowDownRight className="w-3.5 h-3.5" />}
                {delta < 0
                  ? `↓ ${Math.abs(Math.round(delta))} 分`
                  : delta > 0
                    ? `↑ +${Math.round(delta)} 分`
                    : '持平 0 分'}
              </span>
            </div>
            {wordDeltaPct !== null && (
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                字数波动 {wordDeltaPct > 0 ? `+${wordDeltaPct}%` : `${wordDeltaPct}%`}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {metricCards.map((item) => (
          <div key={item.key} className="p-2.5 rounded-xl bg-surface/90 border border-border/80 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">{item.label}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-100">
                {item.value}
                {item.unit}
              </span>
            </div>
            <Progress value={item.value} label={item.label} tone={item.tone} />
            <span className="block text-[10px] text-slate-500">{item.subLabel}</span>
          </div>
        ))}
      </div>

      {activeReport.topFlags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-xs text-slate-400 mr-1">主要特征标记：</span>
          {activeReport.topFlags.map((flag) => (
            <Badge key={flag} tone="warning" size="sm" className="shrink">
              {flag}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
