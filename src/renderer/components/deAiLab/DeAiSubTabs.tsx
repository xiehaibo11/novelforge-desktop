import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Download } from 'lucide-react';
import type { AiDetectionReport, DeAiResult } from '@shared/types';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/SegmentedControl';
import { TabsList, TabsTrigger } from '../ui/Tabs';
import type { ResultTab } from './deAiLabFormat';

export interface DeAiSubTabsProps {
  readonly activeReport: AiDetectionReport;
  readonly activeSubTab: ResultTab;
  readonly handleExportReport: () => Promise<void>;
  readonly exporting: boolean;
  readonly rewriteResult: DeAiResult | null;
  readonly heatmapSource: 'after' | 'before';
  readonly setHeatmapSource: Dispatch<SetStateAction<'after' | 'before'>>;
}

/** 结果标签栏；要放在 DeAiResultPane 的 <Tabs> 里面 */
export function DeAiSubTabs({
  activeReport,
  activeSubTab,
  handleExportReport,
  exporting,
  rewriteResult,
  heatmapSource,
  setHeatmapSource,
}: DeAiSubTabsProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
      <TabsList aria-label="检测结果">
        <TabsTrigger value="heatmap">热力图逐句检测 ({activeReport.sentences.length})</TabsTrigger>
        <TabsTrigger value="diff">前后 Diff 对比</TabsTrigger>
        <TabsTrigger value="result">润色后正文</TabsTrigger>
      </TabsList>

      <div className="flex items-center gap-2">
        <Button size="xs" onClick={() => void handleExportReport()} disabled={exporting} className="gap-1">
          <Download className="w-3 h-3 text-cyber-ink" />
          导出检测报告 (.md)
        </Button>
        {activeSubTab === 'heatmap' && rewriteResult && (
          <SegmentedControl
            aria-label="热力图看哪一版"
            variant="soft"
            size="xs"
            value={heatmapSource}
            onValueChange={setHeatmapSource}
            className="rounded-lg"
            options={[
              {
                value: 'after',
                label: `润色后 (${Math.round(rewriteResult.afterReport.overallScore)})`,
                className: 'font-medium data-[state=checked]:text-success',
              },
              {
                value: 'before',
                label: `润色前 (${Math.round(rewriteResult.beforeReport.overallScore)})`,
                className: 'font-medium data-[state=checked]:text-danger',
              },
            ]}
          />
        )}
      </div>
    </div>
  );
}
