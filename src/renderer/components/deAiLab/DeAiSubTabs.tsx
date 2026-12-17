import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Download } from 'lucide-react';
import type { AiDetectionReport, DeAiResult } from '@shared/types';
import type { ResultTab } from './deAiLabFormat';

export interface DeAiSubTabsProps {
  readonly activeReport: AiDetectionReport;
  readonly activeSubTab: ResultTab;
  readonly setActiveSubTab: Dispatch<SetStateAction<ResultTab>>;
  readonly handleExportReport: () => Promise<void>;
  readonly exporting: boolean;
  readonly rewriteResult: DeAiResult | null;
  readonly heatmapSource: 'after' | 'before';
  readonly setHeatmapSource: Dispatch<SetStateAction<'after' | 'before'>>;
}

export function DeAiSubTabs({
  activeReport,
  activeSubTab,
  setActiveSubTab,
  handleExportReport,
  exporting,
  rewriteResult,
  heatmapSource,
  setHeatmapSource,
}: DeAiSubTabsProps): ReactElement {
  return (
    <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
                <div className="flex items-center gap-2">
                  {(
                    [
                      { id: 'heatmap', label: `热力图逐句检测 (${activeReport.sentences.length})` },
                      { id: 'diff', label: '前后 Diff 对比' },
                      { id: 'result', label: '润色后正文' },
                    ] as const
                  ).map((tab) => {
                    const active = activeSubTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveSubTab(tab.id)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                          active
                            ? 'bg-accent text-white shadow-sm'
                            : 'bg-panel text-slate-400 hover:text-slate-100 border border-border'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleExportReport()}
                    disabled={exporting}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
                  >
                    <Download className="w-3 h-3 text-cyber" />
                    导出检测报告 (.md)
                  </button>
                  {activeSubTab === 'heatmap' && rewriteResult && (
                    <div className="inline-flex items-center p-0.5 rounded-lg bg-panel border border-border text-[11px]">
                      <button
                        type="button"
                        onClick={() => setHeatmapSource('after')}
                        className={`px-2 py-1 rounded-md font-medium ${
                          heatmapSource === 'after' ? 'bg-surface text-emerald-300' : 'text-slate-400'
                        }`}
                      >
                        润色后 ({Math.round(rewriteResult.afterReport.overallScore)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeatmapSource('before')}
                        className={`px-2 py-1 rounded-md font-medium ${
                          heatmapSource === 'before' ? 'bg-surface text-rose-300' : 'text-slate-400'
                        }`}
                      >
                        润色前 ({Math.round(rewriteResult.beforeReport.overallScore)})
                      </button>
                    </div>
                  )}
                </div>
              </div>
    </>
  );
}
