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
import { Sparkles } from 'lucide-react';
import { Spinner } from '../ui/Spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/Tabs';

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

/** 右栏下半：融书蓝图预览（生成中、还没有、有蓝图三种状态） */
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
  return (
    <div className="bg-surface border border-border rounded-2xl p-5 space-y-5">
      {generating && !activeBlueprint ? (
        <div className="py-14 flex flex-col items-center justify-center gap-3 text-slate-400">
          <Spinner className="w-7 h-7 text-accent-ink" />
          <p className="text-sm">正在重组世界观规则、黄金三章冲突与试写开篇…</p>
        </div>
      ) : !activeBlueprint ? (
        <div className="py-14 px-6 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-2.5">
          <div className="w-11 h-11 rounded-2xl bg-panel border border-border mx-auto flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-cyber-ink" />
          </div>
          <p className="text-sm font-medium text-slate-200">尚未生成融书蓝图</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            勾选左侧拆书库作品并调整上方四维权重，点击「一键融书生成蓝图」，即可获得剧情短书名候选、硬核设定、黄金三章细纲以及可直接去 AI 味的试写开篇。
          </p>
        </div>
      ) : (
        <>
          <BlueprintMetaBar activeBlueprint={activeBlueprint} fusionHistory={fusionHistory} selection={selection} active={active} generation={generation} blueprintExport={blueprintExport} onLaunchFromBlueprint={onLaunchFromBlueprint} setLaunchModalState={setLaunchModalState} onRemoveBlueprint={onRemoveBlueprint} onClearBlueprints={onClearBlueprints} onSendToDeAi={onSendToDeAi} />

          <Tabs value={subTab} onValueChange={setSubTab} className="space-y-5">
            <div className="border-b border-border/80 pb-3">
              <TabsList aria-label="蓝图内容">
                <TabsTrigger value="overview">推荐标题与核心设定</TabsTrigger>
                <TabsTrigger value="chapters">分章细纲 ({activeBlueprint.goldenThreeChapters.length}章)</TabsTrigger>
                <TabsTrigger value="opening">试写开篇</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="overview">
              <BlueprintOverviewTab activeBlueprint={activeBlueprint} project={project} titleChecks={titleChecks} replacement={replacement} />
            </TabsContent>
            {/* 细纲支持 3 章到整书 2000 章 */}
            <TabsContent value="chapters">
              <BlueprintChaptersTab activeBlueprint={activeBlueprint} chapterFilter={chapterFilter} onLaunchFromBlueprint={onLaunchFromBlueprint} setLaunchModalState={setLaunchModalState} />
            </TabsContent>
            <TabsContent value="opening">
              <BlueprintOpeningTab activeBlueprint={activeBlueprint} blueprintExport={blueprintExport} onLaunchFromBlueprint={onLaunchFromBlueprint} setLaunchModalState={setLaunchModalState} onSendToDeAi={onSendToDeAi} />
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
