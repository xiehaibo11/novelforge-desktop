import type { ReactElement, Dispatch, SetStateAction } from 'react';
import { formatBlueprintTime } from './blueprintFormat';
import type { ActiveBlueprintState } from './useActiveBlueprint';
import type { BlueprintExportState } from './useBlueprintExport';
import type { FusionGenerationState } from './useFusionGeneration';
import type { FusionSelectionState } from './useFusionSelection';
import type { LaunchFromBlueprintFn, LaunchModalState } from './useLaunchNovel';
import { FUSION_GENRE_OPTIONS } from '@shared/constants';
import type { FusionBlueprint } from '@shared/types';
import { AlertTriangle, ArrowRight, Download, History, Loader2, PenTool, RefreshCw, Sparkles, Trash2, Wand2, X } from 'lucide-react';

export interface BlueprintMetaBarProps {
  readonly fusionHistory: FusionBlueprint[];
  readonly selection: FusionSelectionState;
  readonly active: ActiveBlueprintState;
  readonly activeBlueprint: FusionBlueprint;
  readonly generation: FusionGenerationState;
  readonly blueprintExport: BlueprintExportState;
  readonly onLaunchFromBlueprint?: LaunchFromBlueprintFn;
  readonly setLaunchModalState: Dispatch<SetStateAction<LaunchModalState | null>>;
  readonly onRemoveBlueprint?: (id: string) => Promise<void>;
  readonly onClearBlueprints?: () => Promise<void>;
  readonly onSendToDeAi: (openingSample: string) => void;
}

export function BlueprintMetaBar({
  fusionHistory,
  selection,
  active,
  activeBlueprint,
  generation,
  blueprintExport,
  onLaunchFromBlueprint,
  setLaunchModalState,
  onRemoveBlueprint,
  onClearBlueprints,
  onSendToDeAi,
}: BlueprintMetaBarProps): ReactElement {
  const { selectedIds } = selection;
  const { setActiveBlueprintId, selectionDiffersFromBlueprint } = active;
  const { generating, handleGenerateFusion, blueprintCardRef } = generation;
  const { exportingMd, handleExportBlueprint } = blueprintExport;
  return (
    <div ref={blueprintCardRef} className="space-y-3 pb-4 border-b border-border/80">
      {/* Selection vs Blueprint Mismatch Alert */}
      {selectionDiffersFromBlueprint && (
        <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/45 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-start gap-2 min-w-0 flex-1 text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              你在左侧已重新勾选了新的拆书组合（共 {selectedIds.length} 本），下方展示的仍是上一轮旧蓝图。建议先重新生成蓝图，再清空旧记忆立项，避免新旧书内容混合。
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleGenerateFusion()}
            disabled={generating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 shrink-0 transition-colors disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            按当前已选重新融书
          </button>
        </div>
      )}

      {/* Next-Step Prominent Launch-to-Write Banner */}
      {onLaunchFromBlueprint && (
        <div className="p-3.5 rounded-xl bg-gradient-to-r from-accent/15 via-accent/10 to-cyber/10 border border-accent/45 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5 flex-1">
            <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
              <PenTool className="w-4 h-4 text-accent shrink-0" />
              蓝图已就绪！立项时自动隔离旧记忆（书名/大纲/角色/伏笔/账本全量同步）
            </div>
            <p className="text-[11px] text-slate-400">
              覆盖当前书将自动清空旧书全部记忆与正文；或作为独立新书立项，彻底避免多本书串戏混合。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setLaunchModalState({
                  blueprint: activeBlueprint,
                  startChapterNo: 1,
                  initialMode: 'apply-current',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-cyber hover:bg-sky-500 text-white shadow-sm transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              清空旧记忆覆盖本书
            </button>
            <button
              type="button"
              onClick={() =>
                setLaunchModalState({
                  blueprint: activeBlueprint,
                  startChapterNo: 1,
                  initialMode: 'new-project',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-accent hover:bg-orange-500 text-white shadow-md shadow-accent/25 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              新建独立新书开写
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
              activeBlueprint.mode === 'llm'
                ? 'bg-cyber/15 text-cyber border-cyber/30'
                : 'bg-accent/15 text-accent border-accent/30'
            }`}
          >
            {activeBlueprint.mode === 'llm' ? 'LLM 深度蓝图' : '本地融书蓝图'}
          </span>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {formatBlueprintTime(activeBlueprint.createdAt)}
          </span>
          {activeBlueprint.genreApplied && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-panel text-cyber border border-cyber/30">
              {FUSION_GENRE_OPTIONS.find((g) => g.value === activeBlueprint.genreApplied)
                ?.label ?? activeBlueprint.genreApplied}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSendToDeAi(activeBlueprint.openingSample)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent/15 hover:bg-accent/25 text-orange-200 border border-accent/40 transition-colors"
          >
            <Wand2 className="w-3.5 h-3.5 text-accent" />
            送到去AI味实验室
          </button>
          <button
            type="button"
            onClick={() => void handleExportBlueprint(activeBlueprint)}
            disabled={exportingMd}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
          >
            {exportingMd ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5 text-cyber" />
            )}
            导出蓝图 (.md)
          </button>
        </div>
      </div>

      {/* Historical Blueprints Selector + Single/All Clear */}
      {fusionHistory.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs text-slate-400 shrink-0">
              <History className="w-3.5 h-3.5" />
              历史蓝图 ({fusionHistory.length})：
            </span>
            <div className="flex flex-wrap gap-1.5">
              {fusionHistory.map((item, idx) => {
                const isSelected = item.id === activeBlueprint.id;
                return (
                  <div
                    key={item.id}
                    className={`inline-flex items-center rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-cyber/15 text-cyber border-cyber/40'
                        : 'bg-panel text-slate-400 border-border hover:text-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveBlueprintId(item.id)}
                      className="px-2 py-1 text-xs font-mono tabular-nums"
                    >
                      #{fusionHistory.length - idx} · {formatBlueprintTime(item.createdAt)}
                    </button>
                    {onRemoveBlueprint && (
                      <button
                        type="button"
                        onClick={() => void onRemoveBlueprint(item.id)}
                        title="删除此条历史融书蓝图"
                        className="pr-1.5 pl-0.5 py-1 text-slate-500 hover:text-rose-400 transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {onClearBlueprints && (
            <button
              type="button"
              onClick={() => void onClearBlueprints()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/12 hover:bg-rose-500/22 text-rose-300 border border-rose-500/35 transition-colors shrink-0"
            >
              <Trash2 className="w-3 h-3" />
              清空全部蓝图 ({fusionHistory.length})
            </button>
          )}
        </div>
      )}

      {/* Source Books Chips */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-slate-500">融合源书：</span>
        {activeBlueprint.sourceBookTitles.map((srcTitle) => (
          <span
            key={`${activeBlueprint.id}-${srcTitle}`}
            className="px-2 py-0.5 rounded-md bg-panel text-slate-300 border border-border/80"
          >
            《{srcTitle.replace(/^《|》$/g, '').trim() || srcTitle}》
          </span>
        ))}
      </div>

      {activeBlueprint.warning && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{activeBlueprint.warning}</span>
        </div>
      )}
    </div>
  );
}
