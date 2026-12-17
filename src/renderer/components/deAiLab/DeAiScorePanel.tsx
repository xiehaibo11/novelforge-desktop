import type { ReactElement } from 'react';
import { ArrowDownRight, ArrowRight, Shield, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { AiDetectionReport, DeAiResult } from '@shared/types';
import { getRiskMeta } from './deAiLabFormat';
import type { MetricCardItem } from './deAiLabFormat';

export interface DeAiScorePanelProps {
  readonly activeReport: AiDetectionReport;
  readonly riskMeta: ReturnType<typeof getRiskMeta>;
  readonly rewriteResult: DeAiResult | null;
  readonly metricCards: MetricCardItem[];
  readonly wordDeltaPct: number | null;
}

export function DeAiScorePanel({
  activeReport,
  riskMeta,
  rewriteResult,
  metricCards,
  wordDeltaPct,
}: DeAiScorePanelProps): ReactElement {
  return (
    <>
              <div className="p-4 rounded-2xl bg-panel/75 border border-border space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  {/* Overall Score + Risk Pill */}
                  <div className="flex items-center gap-4">
                    <div className="flex items-baseline gap-1.5">
                      <span
                        className={`text-4xl font-bold font-mono tabular-nums tracking-tight ${riskMeta.scoreClass}`}
                      >
                        {Math.round(activeReport.overallScore)}
                      </span>
                      <span className="text-xs font-mono text-slate-500">/ 100</span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${riskMeta.badgeClass}`}
                        >
                          {activeReport.riskLevel === 'low' ? (
                            <ShieldCheck className="w-3.5 h-3.5" />
                          ) : activeReport.riskLevel === 'medium' ? (
                            <Shield className="w-3.5 h-3.5" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5" />
                          )}
                          {riskMeta.label}
                        </span>
                        {rewriteResult && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] bg-surface text-slate-400 border border-border">
                            {rewriteResult.modeUsed === 'llm' ? 'LLM 精修' : '本地引擎'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono tabular-nums text-slate-400">
                        共分析 {activeReport.charCount} 字 · {activeReport.sentenceCount} 句
                        {typeof activeReport.repetitionScore === 'number' && (
                          <span className="ml-2 text-cyber">
                            结构重复度 {Math.round(activeReport.repetitionScore)}
                          </span>
                        )}
                        {rewriteResult?.chunksProcessed && rewriteResult.chunksProcessed > 1 && (
                          <span className="ml-2 text-emerald-300">
                            分 {rewriteResult.chunksProcessed} 段精修
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Score Delta Badge when rewrite completed */}
                  {rewriteResult && (
                    <div className="flex flex-col items-end gap-1">
                      <div
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono tabular-nums text-sm font-bold ${
                          rewriteResult.scoreDelta < 0
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                            : rewriteResult.scoreDelta > 0
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                              : 'bg-surface text-slate-300 border-border'
                        }`}
                      >
                        <span className="text-slate-400">
                          {Math.round(rewriteResult.beforeReport.overallScore)}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                        <span
                          className={
                            rewriteResult.scoreDelta <= 0 ? 'text-emerald-300' : 'text-amber-300'
                          }
                        >
                          {Math.round(rewriteResult.afterReport.overallScore)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-0.5 text-xs px-1.5 py-0.5 rounded-md ${
                            rewriteResult.scoreDelta < 0
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : rewriteResult.scoreDelta > 0
                                ? 'bg-amber-500/20 text-amber-200'
                                : 'bg-panel text-slate-300'
                          }`}
                        >
                          {rewriteResult.scoreDelta < 0 && (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          )}
                          {rewriteResult.scoreDelta < 0
                            ? `↓ ${Math.abs(Math.round(rewriteResult.scoreDelta))} 分`
                            : rewriteResult.scoreDelta > 0
                              ? `↑ +${Math.round(rewriteResult.scoreDelta)} 分`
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

                {/* 6-Metric Mini Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {metricCards.map((item) => {
                    const widthPct = Math.max(0, Math.min(100, item.value));
                    return (
                      <div
                        key={item.key}
                        className="p-2.5 rounded-xl bg-surface/90 border border-border/80 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300 font-medium">{item.label}</span>
                          <span className="font-mono tabular-nums font-semibold text-slate-100">
                            {item.value}
                            {item.unit}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-canvas overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${item.barClass}`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                        <span className="block text-[10px] text-slate-500">{item.subLabel}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Top Flags */}
                {activeReport.topFlags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-xs text-slate-400 mr-1">主要特征标记：</span>
                    {activeReport.topFlags.map((flag) => (
                      <span
                        key={flag}
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-500/15 text-amber-200 border border-amber-500/30"
                      >
                        {flag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
    </>
  );
}
