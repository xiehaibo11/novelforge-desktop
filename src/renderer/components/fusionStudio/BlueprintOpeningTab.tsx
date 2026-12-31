import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { BlueprintExportState } from './useBlueprintExport';
import type { LaunchFromBlueprintFn, LaunchModalState } from './useLaunchNovel';
import type { FusionBlueprint } from '@shared/types';
import { Check, Copy, Download, PenTool, Send } from 'lucide-react';
import { Button } from '../ui/Button';

export interface BlueprintOpeningTabProps {
  readonly activeBlueprint: FusionBlueprint;
  readonly blueprintExport: BlueprintExportState;
  readonly onLaunchFromBlueprint?: LaunchFromBlueprintFn;
  readonly setLaunchModalState: Dispatch<SetStateAction<LaunchModalState | null>>;
  readonly onSendToDeAi: (openingSample: string) => void;
}

/** 试写开篇样稿和它的四个去向 */
export function BlueprintOpeningTab({
  activeBlueprint,
  blueprintExport,
  onLaunchFromBlueprint,
  setLaunchModalState,
  onSendToDeAi,
}: BlueprintOpeningTabProps): ReactElement {
  const { exportingMd, handleExportBlueprint, copiedOpening, handleCopyOpening } = blueprintExport;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-mono tabular-nums text-slate-400">
          试写开篇样稿 · {activeBlueprint.openingSample.length} 字
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {onLaunchFromBlueprint && (
            <Button
              variant="tinted"
              onClick={() => setLaunchModalState({ blueprint: activeBlueprint, startChapterNo: 1 })}
              className="px-3.5"
            >
              <PenTool className="w-3.5 h-3.5" />
              带开篇进写作工坊扩满 4000 字
            </Button>
          )}
          <Button
            disabled={!activeBlueprint.openingSample.trim()}
            onClick={() => void handleCopyOpening(activeBlueprint.openingSample)}
          >
            {copiedOpening ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
            复制开篇
          </Button>
          <Button onClick={() => void handleExportBlueprint(activeBlueprint)} disabled={exportingMd}>
            <Download className="w-3.5 h-3.5 text-cyber-ink" />
            导出蓝图 (.md)
          </Button>
          <Button
            variant="primary"
            disabled={!activeBlueprint.openingSample.trim()}
            onClick={() => onSendToDeAi(activeBlueprint.openingSample)}
            className="px-3.5 shadow-sm"
          >
            <Send className="w-3.5 h-3.5" />
            送到去AI味实验室
          </Button>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-canvas border border-border text-sm leading-7 text-slate-200 whitespace-pre-wrap">
        {activeBlueprint.openingSample.trim() || '（本次蓝图未附带试写开篇样稿，进入写作工坊后将直接按第 1 章细纲原创生成，不套用固定模板样章）'}
      </div>
    </div>
  );
}
