import type { ReactElement, Dispatch, SetStateAction } from 'react';
import { BlueprintChaptersTab } from './BlueprintChaptersTab';
import { BlueprintMetaBar } from './BlueprintMetaBar';
import { BlueprintOpeningTab } from './BlueprintOpeningTab';
import { BlueprintOverviewTab } from './BlueprintOverviewTab';
import type { BlueprintSubTab } from './constants';
import type { ActiveBlueprintState } from './useActiveBlueprint';
import type { BlueprintChapterFilterState } from './useBlueprintChapterFilter';
import type { BlueprintExportState } from './useBlueprintExport';
import type { FusionGenerationState } from './useFusionGeneration';
import type { FusionSelectionState } from './useFusionSelection';
import type { LaunchFromBlueprintFn, LaunchModalState } from './useLaunchNovel';
import type { TitleReplacementState } from './useTitleReplacement';
import type { TitleUniquenessState } from './useTitleUniquenessChecks';
import type { FusionBlueprint, NovelProject } from '@shared/types';
import { Loader2, Sparkles } from 'lucide-react';

export interface BlueprintPreviewCardProps {
  readonly project: NovelProject;
  readonly fusionHistory: FusionBlueprint[];
  readonly onLaunchFromBlueprint?: LaunchFromBlueprintFn;
  readonly setLaunchModalState: Dispatch<SetStateAction<LaunchModalState | null>>;
  readonly onRemoveBlueprint?: (id: string) => Promise<void>;
  readonly onClearBlueprints?: () => Promise<void>;
  readonly onSendToDeAi: (openingSample: string) => void;
  readonly subTab: BlueprintSubTab;
  readonly setSubTab: Dispatch<SetStateAction<BlueprintSubTab>>;
  readonly selection: FusionSelectionState;
  readonly active: ActiveBlueprintState;
  readonly chapterFilter: BlueprintChapterFilterState;
  readonly titleChecks: TitleUniquenessState;
  readonly replacement: TitleReplacementState;
  readonly generation: FusionGenerationState;
  readonly blueprintExport: BlueprintExportState;
}

export function BlueprintPreviewCard({
  project,
  fusionHistory,
  onLaunchFromBlueprint,
  setLaunchModalState,
  onRemoveBlueprint,
  onClearBlueprints,
  onSendToDeAi,
  subTab,
  setSubTab,
  selection,
  active,
  chapterFilter,
  titleChecks,
  replacement,
  generation,
  blueprintExport,
}: BlueprintPreviewCardProps): ReactElement {
  const { activeBlueprint } = active;
  const { generating } = generation;
  // Blueprint Preview Card
  return (
    <div className="bg-surface border border-border rounded-2xl p-5 space-y-5">
      {generating && !activeBlueprint ? (
        <div className="py-14 flex flex-col items-center justify-center gap-3 text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin text-accent" />
          <p className="text-sm">正在重组世界观规则、黄金三章冲突与试写开篇…</p>
        </div>
      ) : !activeBlueprint ? (
        <div className="py-14 px-6 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-2.5">
          <div className="w-11 h-11 rounded-2xl bg-panel border border-border mx-auto flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-cyber" />
          </div>
          <p className="text-sm font-medium text-slate-200">尚未生成融书蓝图</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            勾选左侧拆书库作品并调整上方四维权重，点击「一键融书生成蓝图」，即可获得剧情短书名候选、硬核设定、黄金三章细纲以及可直接去 AI 味的试写开篇。
          </p>
        </div>
      ) : (
        <>
        {/* Blueprint Top Meta + History Selector */}
          <BlueprintMetaBar activeBlueprint={activeBlueprint} fusionHistory={fusionHistory} selection={selection} active={active} generation={generation} blueprintExport={blueprintExport} onLaunchFromBlueprint={onLaunchFromBlueprint} setLaunchModalState={setLaunchModalState} onRemoveBlueprint={onRemoveBlueprint} onClearBlueprints={onClearBlueprints} onSendToDeAi={onSendToDeAi} />

        {/* Blueprint Sub-Tabs */}
        <div className="flex items-center gap-2 border-b border-border/80 pb-3">
          {(
            [
              { id: 'overview', label: '推荐标题与核心设定' },
              {
                id: 'chapters',
                label: `分章细纲 (${activeBlueprint.goldenThreeChapters.length}章)`,
              },
              { id: 'opening', label: '试写开篇' },
            ] as const
          ).map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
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

        {/* Sub-tab 1: Recommended Titles & Core World/Golden Finger/Protagonist/Dialogue */}
        {subTab === 'overview' && (
          <BlueprintOverviewTab activeBlueprint={activeBlueprint} project={project} titleChecks={titleChecks} replacement={replacement} />
        )}

        {/* Sub-tab 2: Chapter Outlines (supports 3 up to 2000 full-book chapters cleanly) */}
        {subTab === 'chapters' && (
          <BlueprintChaptersTab activeBlueprint={activeBlueprint} chapterFilter={chapterFilter} onLaunchFromBlueprint={onLaunchFromBlueprint} setLaunchModalState={setLaunchModalState} />
        )}

        {/* Sub-tab 3: Opening Sample */}
        {subTab === 'opening' && (
          <BlueprintOpeningTab activeBlueprint={activeBlueprint} blueprintExport={blueprintExport} onLaunchFromBlueprint={onLaunchFromBlueprint} setLaunchModalState={setLaunchModalState} onSendToDeAi={onSendToDeAi} />
        )}
      </>
    )}
  </div>
  );
}
