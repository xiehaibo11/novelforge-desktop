import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { BlueprintExportState } from './useBlueprintExport';
import type { LaunchFromBlueprintFn, LaunchModalState } from './useLaunchNovel';
import type { FusionBlueprint } from '@shared/types';
import { Check, Copy, Download, PenTool, Send } from 'lucide-react';

export interface BlueprintOpeningTabProps {
  readonly activeBlueprint: FusionBlueprint;
  readonly blueprintExport: BlueprintExportState;
  readonly onLaunchFromBlueprint?: LaunchFromBlueprintFn;
  readonly setLaunchModalState: Dispatch<SetStateAction<LaunchModalState | null>>;
  readonly onSendToDeAi: (openingSample: string) => void;
}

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
            <button
              type="button"
              onClick={() =>
                setLaunchModalState({
                  blueprint: activeBlueprint,
                  startChapterNo: 1,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/45 transition-colors"
            >
              <PenTool className="w-3.5 h-3.5" />
              带开篇进写作工坊扩满 4000 字
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopyOpening(activeBlueprint.openingSample)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors"
          >
            {copiedOpening ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            复制开篇
          </button>
          <button
            type="button"
            onClick={() => void handleExportBlueprint(activeBlueprint)}
            disabled={exportingMd}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-cyber" />
            导出蓝图 (.md)
          </button>
          <button
            type="button"
            onClick={() => onSendToDeAi(activeBlueprint.openingSample)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm"
          >
            <Send className="w-3.5 h-3.5" />
            送到去AI味实验室
          </button>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-canvas border border-border text-sm leading-7 text-slate-200 whitespace-pre-wrap">
        {activeBlueprint.openingSample}
      </div>
    </div>
  );
}
