import type { ReactElement } from 'react';
import { AlertCircle, RefreshCw, ScanSearch, Wand2 } from 'lucide-react';
import type { AiDetectionReport, DeAiResult } from '@shared/types';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { Tabs, TabsContent } from '../ui/Tabs';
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
    <section className="xl:col-span-7 bg-surface border border-border rounded-2xl p-5 flex flex-col gap-5 min-h-[580px]">
      {errorMsg && (
        <div role="alert" className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <Button
            variant="danger"
            size="xs"
            onClick={() => void (rewriteResult ? handleRewrite() : handleDetect())}
            className="gap-1 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            重试
          </Button>
        </div>
      )}

      {busy && !activeReport ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 py-20 text-slate-400">
          <Spinner className="w-8 h-8 text-cyber-ink" />
          <p className="text-sm">
            {rewriting ? 'AI 正在找问题、改写，再和原文逐段比较，约 1 分钟…' : 'AI 正在逐句检测，约 20 秒…'}
          </p>
        </div>
      ) : !activeReport || !riskMeta ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-16 px-6 rounded-xl border border-dashed border-border bg-panel/25 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-panel border border-border flex items-center justify-center">
            <ScanSearch className="w-6 h-6 text-cyber-ink" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <p className="text-sm font-semibold text-slate-100">还没有检测</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              左侧载入正文后，可以先让 AI 检测，也可以直接一键去 AI 味，改完逐段和原文对比。
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Button variant="tinted" size="md" onClick={() => void handleDetect()} className="px-4">
              <ScanSearch className="w-3.5 h-3.5" />
              检测 AI 味
            </Button>
            <Button variant="primary" size="md" onClick={() => void handleRewrite()} className="px-4">
              <Wand2 className="w-3.5 h-3.5" />
              直接一键去 AI 味
            </Button>
          </div>
        </div>
      ) : (
        <>
          <DeAiScorePanel
            activeReport={activeReport}
            riskMeta={riskMeta}
            rewriteResult={rewriteResult}
            metricCards={metricCards}
            wordDeltaPct={wordDeltaPct}
          />

          {/* 三个结果标签页：逐句热力图 / 前后对比 / 润色后正文 */}
          <Tabs value={activeSubTab} onValueChange={setActiveSubTab} className="flex flex-col gap-5">
            <DeAiSubTabs
              activeReport={activeReport}
              activeSubTab={activeSubTab}
              handleExportReport={handleExportReport}
              exporting={exporting}
              rewriteResult={rewriteResult}
              heatmapSource={heatmapSource}
              setHeatmapSource={setHeatmapSource}
            />

            <TabsContent value="heatmap">
              <DeAiHeatmap sentences={activeReport.sentences} />
            </TabsContent>

            <TabsContent value="diff">
              <DeAiDiffView
                rewriteResult={rewriteResult}
                handleRewrite={handleRewrite}
                handleAdoptRewritten={handleAdoptRewritten}
                adoptBusy={adoptBusy}
                adoptLabel={adoptLabel}
              />
            </TabsContent>

            <TabsContent value="result">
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
            </TabsContent>
          </Tabs>
        </>
      )}
    </section>
  );
}
