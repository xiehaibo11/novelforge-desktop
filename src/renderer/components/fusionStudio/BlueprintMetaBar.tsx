import { useState, type ReactElement, type Dispatch, type SetStateAction } from 'react';
import { formatBlueprintTime } from './blueprintFormat';
import type { ActiveBlueprintState } from './useActiveBlueprint';
import type { BlueprintExportState } from './useBlueprintExport';
import type { FusionGenerationState } from './useFusionGeneration';
import type { FusionSelectionState } from './useFusionSelection';
import type { LaunchFromBlueprintFn, LaunchModalState } from './useLaunchNovel';
import { FUSION_GENRE_OPTIONS } from '@shared/constants';
import type { FusionBlueprint } from '@shared/types';
import { AlertTriangle, ArrowRight, Download, History, PenTool, RefreshCw, Sparkles, Trash2, Wand2, X } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { IconButton } from '../ui/IconButton';
import { Spinner } from '../ui/Spinner';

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

/** 蓝图顶部：立项入口、导出、历史蓝图切换和清空 */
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
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  // 确认框挂在本页签里：页签被隐藏时跟着隐藏
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null);

  return (
    <div ref={blueprintCardRef} className="space-y-3 pb-4 border-b border-border/80">
      {selectionDiffersFromBlueprint && (
        <div className="p-3 rounded-xl bg-warning/10 border border-warning/45 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-start gap-2 min-w-0 flex-1 text-warning">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              你在左侧已重新勾选了新的拆书组合（共 {selectedIds.length} 本），下方展示的仍是上一轮旧蓝图。建议先重新生成蓝图，再清空旧记忆立项，避免新旧书内容混合。
            </span>
          </div>
          <Button
            variant="primary"
            onClick={() => void handleGenerateFusion()}
            disabled={generating}
            className="bg-warning dark:text-canvas shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            按当前已选重新融书
          </Button>
        </div>
      )}

      {onLaunchFromBlueprint && (
        <div className="p-3.5 rounded-xl bg-gradient-to-r from-accent/15 via-accent/10 to-cyber/10 border border-accent/45 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5 flex-1">
            <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
              <PenTool className="w-4 h-4 text-accent-ink shrink-0" />
              蓝图已就绪！立项时自动隔离旧记忆（书名/大纲/角色/伏笔/账本全量同步）
            </div>
            <p className="text-[11px] text-slate-400">
              覆盖当前书将自动清空旧书全部记忆与正文；或作为独立新书立项，彻底避免多本书串戏混合。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="primary"
              size="md"
              onClick={() => setLaunchModalState({ blueprint: activeBlueprint, startChapterNo: 1, initialMode: 'apply-current' })}
              className="bg-cyber dark:text-canvas font-bold shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              清空旧记忆覆盖本书
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={() => setLaunchModalState({ blueprint: activeBlueprint, startChapterNo: 1, initialMode: 'new-project' })}
              className="font-bold shadow-md shadow-accent/25"
            >
              <Sparkles className="w-3.5 h-3.5" />
              新建独立新书开写
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={activeBlueprint.mode === 'llm' ? 'cyber' : 'accent'} size="md" pill className="font-semibold">
            {activeBlueprint.mode === 'llm' ? 'AI 蓝图' : '旧版蓝图 · 非 AI'}
          </Badge>
          <span className="text-xs font-mono tabular-nums text-slate-400">{formatBlueprintTime(activeBlueprint.createdAt)}</span>
          {activeBlueprint.genreApplied && (
            <Badge size="sm" className="bg-panel text-cyber-ink border-cyber/30">
              {FUSION_GENRE_OPTIONS.find((g) => g.value === activeBlueprint.genreApplied)?.label ?? activeBlueprint.genreApplied}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="tinted" tone="accent" onClick={() => onSendToDeAi(activeBlueprint.openingSample)}>
            <Wand2 className="w-3.5 h-3.5" />
            送到去AI味实验室
          </Button>
          <Button onClick={() => void handleExportBlueprint(activeBlueprint)} disabled={exportingMd}>
            {exportingMd ? <Spinner /> : <Download className="w-3.5 h-3.5 text-cyber-ink" />}
            导出蓝图 (.md)
          </Button>
        </div>
      </div>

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
                    className={cn(
                      'inline-flex items-center rounded-lg border transition-colors',
                      isSelected ? 'bg-cyber/15 text-cyber-ink border-cyber/40' : 'bg-panel text-slate-400 border-border hover:text-slate-200',
                    )}
                  >
                    <Button
                      variant="ghost"
                      size="xs"
                      aria-pressed={isSelected}
                      onClick={() => setActiveBlueprintId(item.id)}
                      className="px-2 text-xs font-normal font-mono tabular-nums text-inherit hover:text-inherit hover:bg-transparent"
                    >
                      #{fusionHistory.length - idx} · {formatBlueprintTime(item.createdAt)}
                    </Button>
                    {onRemoveBlueprint && (
                      <IconButton
                        aria-label="删除此条历史融书蓝图"
                        tone="danger"
                        size="sm"
                        onClick={() => void onRemoveBlueprint(item.id)}
                        className="mr-0.5 text-slate-500 hover:bg-transparent"
                      >
                        <X className="w-3 h-3" />
                      </IconButton>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {onClearBlueprints && (
            <Button variant="danger" size="xs" onClick={() => setConfirmClear(true)} className="gap-1 shrink-0">
              <Trash2 className="w-3 h-3" />
              清空全部蓝图 ({fusionHistory.length})
            </Button>
          )}
          <span ref={setAnchor} className="contents" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-slate-500">融合源书：</span>
        {activeBlueprint.sourceBookTitles.map((srcTitle) => (
          <Badge key={`${activeBlueprint.id}-${srcTitle}`} size="sm" className="shrink bg-panel text-xs font-normal">
            《{srcTitle.replace(/^《|》$/g, '').trim() || srcTitle}》
          </Badge>
        ))}
      </div>

      {activeBlueprint.warning && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-warning/10 border border-warning/30 text-xs text-warning">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{activeBlueprint.warning}</span>
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title={`清空全部 ${fusionHistory.length} 份融书蓝图？`}
        description="历史蓝图会全部删除，删了找不回来，想再用只能重新融书生成。拆书资产库和已经立项的书不受影响。"
        confirmLabel="全部清空"
        tone="danger"
        onConfirm={() => {
          setConfirmClear(false);
          void onClearBlueprints?.();
        }}
        container={anchor}
      />
    </div>
  );
}
