import type { ReactElement } from 'react';
import type { AiDetectionReport } from '@shared/types';
import { getRiskMeta, getSentenceCardClass } from './deAiLabFormat';

export interface DeAiHeatmapProps {
  readonly sentences: AiDetectionReport['sentences'];
}

export function DeAiHeatmap({ sentences }: DeAiHeatmapProps): ReactElement {
  return (
    <>
                <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
                  {sentences.map((issue) => {
                    const issueRisk = getRiskMeta(issue.level);
                    return (
                      <div
                        key={`${issue.index}-${issue.text.slice(0, 12)}`}
                        className={`p-3.5 rounded-xl border space-y-2 ${getSentenceCardClass(
                          issue.level
                        )}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm text-slate-100 leading-relaxed flex-1">
                            <span className="inline-block mr-2 font-mono tabular-nums text-[11px] text-slate-400">
                              #{issue.index + 1}
                            </span>
                            {issue.text}
                          </p>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-semibold border shrink-0 ${issueRisk.badgeClass}`}
                          >
                            {Math.round(issue.riskScore)} 分
                          </span>
                        </div>

                        {(issue.matchedCliches.length > 0 || issue.reasons.length > 0) && (
                          <div className="flex flex-wrap gap-1.5">
                            {issue.matchedCliches.map((cliche) => (
                              <span
                                key={`${issue.index}-cliche-${cliche}`}
                                className="px-2 py-0.5 rounded text-[11px] bg-rose-500/20 text-rose-200 border border-rose-500/35"
                              >
                                套话：{cliche}
                              </span>
                            ))}
                            {issue.reasons.map((reason) => (
                              <span
                                key={`${issue.index}-reason-${reason}`}
                                className="px-2 py-0.5 rounded text-[11px] bg-surface/80 text-slate-300 border border-border"
                              >
                                {reason}
                              </span>
                            ))}
                          </div>
                        )}

                        {issue.suggestion && (
                          <p className="text-xs text-sky-200/90 bg-canvas/60 px-2.5 py-1.5 rounded-lg border border-border/60">
                            <span className="text-cyber font-semibold">改写建议：</span>
                            {issue.suggestion}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
    </>
  );
}
