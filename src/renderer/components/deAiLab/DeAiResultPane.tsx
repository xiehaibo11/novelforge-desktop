import type { ReactElement } from 'react';
import { AlertCircle, AlertTriangle, Loader2, RefreshCw, ScanSearch, Wand2 } from 'lucide-react';
import type { AiDetectionReport, DeAiResult } from '@shared/types';
import { getRiskMeta } from './deAiLabFormat';
import type { MetricCardItem, ResultTab } from './deAiLabFormat';
import type { DeAiDraftActions } from './useDeAiDraftActions';
import type { DeAiLabState } from './useDeAiLabState';
import { DeAiHeatmap } from './DeAiHeatmap';
import { DeAiDiffView } from './DeAiDiffView';
import { DeAiRewrittenView } from './DeAiRewrittenView';
import { DeAiScorePanel } from './DeAiScorePanel';
import { DeAiSubTabs } from './DeAiSubTabs';

export interface DeAiResultPaneProps {
  readonly busy: boolean;
  readonly rewriting: boolean;
  readonly exporting: boolean;
  readonly errorMsg: string | null;
  readonly rewriteResult: DeAiResult | null;
  readonly activeReport: AiDetectionReport | null;
  readonly riskMeta: ReturnType<typeof getRiskMeta> | null;
  readonly metricCards: MetricCardItem[];
  readonly wordDeltaPct: number | null;
  readonly activeSubTab: ResultTab;
  readonly setActiveSubTab: DeAiLabState['setActiveSubTab'];
  readonly heatmapSource: 'after' | 'before';
  readonly setHeatmapSource: DeAiLabState['setHeatmapSource'];
  readonly editableRewritten: string;
  readonly setEditableRewritten: DeAiLabState['setEditableRewritten'];
  readonly copiedRewritten: boolean;
  readonly adoptBusy: boolean;
  readonly adoptLabel: string;
  readonly handleDetect: () => Promise<void>;
  readonly handleRewrite: () => Promise<void>;
  readonly handleExportReport: () => Promise<void>;
  readonly handleExportText: DeAiDraftActions['handleExportText'];
  readonly handleAdoptRewritten: () => Promise<void>;
  readonly handleCopyRewritten: () => Promise<void>;
}

export function DeAiResultPane({
  busy,
  rewriting,
  exporting,
  errorMsg,
  rewriteResult,
  activeReport,
  riskMeta,
  metricCards,
  wordDeltaPct,
  activeSubTab,
  setActiveSubTab,
  heatmapSource,
  setHeatmapSource,
  editableRewritten,
  setEditableRewritten,
  copiedRewritten,
  adoptBusy,
  adoptLabel,
  handleDetect,
  handleRewrite,
  handleExportReport,
  handleExportText,
  handleAdoptRewritten,
  handleCopyRewritten,
}: DeAiResultPaneProps): ReactElement {
  return (
    <>
        {/* Right Pane: Diagnostics Dashboard + Sub-tabs */}
        <section className="xl:col-span-7 bg-surface border border-border rounded-2xl p-5 flex flex-col gap-5 min-h-[580px]">
          {errorMsg && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => void (rewriteResult ? handleRewrite() : handleDetect())}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-medium shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                重试
              </button>
            </div>
          )}

          {rewriteResult?.warning && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{rewriteResult.warning}</span>
            </div>
          )}

          {busy && !activeReport ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 py-20 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-cyber" />
              <p className="text-sm">
                {rewriting ? '正在重塑句式并降低 AI 味评分…' : '正在逐句扫描套话、说教与节奏指标…'}
              </p>
            </div>
          ) : !activeReport || !riskMeta ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-16 px-6 rounded-xl border border-dashed border-border bg-panel/25 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-panel border border-border flex items-center justify-center">
                <ScanSearch className="w-6 h-6 text-cyber" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <p className="text-sm font-semibold text-slate-100">等待启动 AI 味诊断与去味引擎</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  左侧已预载一篇典型高 AI 味示例草稿，点击下方即可立即查看 6 维量化体检报告，或直接一键去 AI 味查看红绿 Diff 降分效果。
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleDetect()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40"
                >
                  <ScanSearch className="w-3.5 h-3.5" />
                  立即检测示例稿
                </button>
                <button
                  type="button"
                  onClick={() => void handleRewrite()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  直接一键去 AI 味
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* AI Flavor Diagnostics Dashboard */}
              <DeAiScorePanel
                activeReport={activeReport}
                riskMeta={riskMeta}
                rewriteResult={rewriteResult}
                metricCards={metricCards}
                wordDeltaPct={wordDeltaPct}
              />

              {/* Sub-Tabs Navigation */}
              <DeAiSubTabs
                activeReport={activeReport}
                activeSubTab={activeSubTab}
                setActiveSubTab={setActiveSubTab}
                handleExportReport={handleExportReport}
                exporting={exporting}
                rewriteResult={rewriteResult}
                heatmapSource={heatmapSource}
                setHeatmapSource={setHeatmapSource}
              />

              {/* Sub-tab 1: Sentence Heatmap */}
              {activeSubTab === 'heatmap' && <DeAiHeatmap sentences={activeReport.sentences} />}

              {/* Sub-tab 2: Before/After Diff */}
              {activeSubTab === 'diff' && (
                <DeAiDiffView
                  rewriteResult={rewriteResult}
                  handleRewrite={handleRewrite}
                  handleAdoptRewritten={handleAdoptRewritten}
                  adoptBusy={adoptBusy}
                  adoptLabel={adoptLabel}
                />
              )}

              {/* Sub-tab 3: Rewritten Clean Result */}
              {activeSubTab === 'result' && (
                <DeAiRewrittenView
                  rewriteResult={rewriteResult}
                  editableRewritten={editableRewritten}
                  setEditableRewritten={setEditableRewritten}
                  copiedRewritten={copiedRewritten}
                  exporting={exporting}
                  adoptBusy={adoptBusy}
                  adoptLabel={adoptLabel}
                  handleRewrite={handleRewrite}
                  handleCopyRewritten={handleCopyRewritten}
                  handleAdoptRewritten={handleAdoptRewritten}
                  handleExportText={handleExportText}
                />
              )}
            </>
          )}
        </section>
    </>
  );
}
