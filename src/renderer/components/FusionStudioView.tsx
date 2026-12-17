import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type {
  DeconstructedBook,
  FusionBlueprint,
  LaunchFromBlueprintRequest,
  NovelProject,
} from '@shared/types';
import type { BlueprintSubTab } from './fusionStudio/constants';
import { useFusionConfig } from './fusionStudio/useFusionConfig';
import { useFusionSelection } from './fusionStudio/useFusionSelection';
import { useActiveBlueprint } from './fusionStudio/useActiveBlueprint';
import { useBlueprintChapterFilter } from './fusionStudio/useBlueprintChapterFilter';
import { useTitleUniquenessChecks } from './fusionStudio/useTitleUniquenessChecks';
import { useTitleReplacement } from './fusionStudio/useTitleReplacement';
import { useFusionGeneration } from './fusionStudio/useFusionGeneration';
import { useBlueprintExport } from './fusionStudio/useBlueprintExport';
import { useImportOwnText } from './fusionStudio/useImportOwnText';
import { useLaunchNovel } from './fusionStudio/useLaunchNovel';
import { FusionStudioHeader } from './fusionStudio/FusionStudioHeader';
import { FusionPipelineGuide } from './fusionStudio/FusionPipelineGuide';
import { FusionBookAssetsPanel } from './fusionStudio/FusionBookAssetsPanel';
import { FusionConfigPanel } from './fusionStudio/FusionConfigPanel';
import { BlueprintPreviewCard } from './fusionStudio/BlueprintPreviewCard';
import { FusionStudioModals } from './fusionStudio/FusionStudioModals';

export interface FusionStudioViewProps {
  api: DesktopApi;
  project: NovelProject;
  deconstructedBooks: DeconstructedBook[];
  fusionHistory: FusionBlueprint[];
  hasLlmConfigured: boolean;
  resetVersion?: number;
  hasWrittenChapters?: boolean;
  preselectedBookIds?: string[] | null;
  onPreselectedBookIdsConsumed?: () => void;
  onBookDeconstructed?: (book: DeconstructedBook) => void;
  onRemoveBook: (id: string) => Promise<void>;
  onClearBooks?: () => Promise<void>;
  onBlueprintGenerated: (blueprint: FusionBlueprint) => void;
  onBlueprintUpdated: (blueprint: FusionBlueprint) => void;
  onRemoveBlueprint?: (id: string) => Promise<void>;
  onClearBlueprints?: () => Promise<void>;
  onApplyTitle: (title: string) => Promise<void>;
  onLaunchFromBlueprint?: (req: LaunchFromBlueprintRequest, autoStartWrite: boolean) => Promise<void>;
  onNavigateToWriter?: () => void;
  onSendToDeAi: (openingSample: string) => void;
  onNavigateToFanqie: () => void;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export function FusionStudioView({
  api,
  project,
  deconstructedBooks,
  fusionHistory,
  hasLlmConfigured,
  resetVersion = 0,
  hasWrittenChapters,
  preselectedBookIds,
  onPreselectedBookIdsConsumed,
  onBookDeconstructed,
  onRemoveBook,
  onClearBooks,
  onBlueprintGenerated,
  onBlueprintUpdated,
  onRemoveBlueprint,
  onClearBlueprints,
  onApplyTitle,
  onLaunchFromBlueprint,
  onNavigateToWriter,
  onSendToDeAi,
  onNavigateToFanqie,
  onNotify,
}: FusionStudioViewProps): ReactElement {
  const isMountedRef = useRef<boolean>(true);
  const autoCheckedBpIdsRef = useRef<Set<string>>(new Set());
  const [subTab, setSubTab] = useState<BlueprintSubTab>('overview');
  const [companionSeedDecon, setCompanionSeedDecon] = useState<DeconstructedBook | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const config = useFusionConfig({ hasLlmConfigured });
  const selection = useFusionSelection({
    deconstructedBooks,
    isMountedRef,
    onRemoveBook,
    referenceBookId: config.referenceBookId,
  });
  const active = useActiveBlueprint({ fusionHistory, selectedIds: selection.selectedIds, deconstructedBooks });
  const { activeBlueprint } = active;
  const chapterFilter = useBlueprintChapterFilter({ activeBlueprint });
  const titleChecks = useTitleUniquenessChecks({
    api,
    isMountedRef,
    onNotify,
    activeBlueprint,
    autoCheckedBpIdsRef,
    projectId: project.id,
    resetVersion,
  });
  const replacement = useTitleReplacement({
    api,
    project,
    isMountedRef,
    onNotify,
    onApplyTitle,
    onBlueprintUpdated,
    activeBlueprint,
    deconstructedBooks,
    config,
    selection,
    getReportForIdea: titleChecks.getReportForIdea,
    setTitleReports: titleChecks.setTitleReports,
  });
  const generation = useFusionGeneration({
    api,
    project,
    isMountedRef,
    onNotify,
    onBlueprintGenerated,
    config,
    selection,
    autoCheckedBpIdsRef,
    setTitleReports: titleChecks.setTitleReports,
    setActiveBlueprintId: active.setActiveBlueprintId,
    setSubTab,
  });
  const blueprintExport = useBlueprintExport({ api, isMountedRef, onNotify, project });
  const importOwn = useImportOwnText({
    api,
    isMountedRef,
    onNotify,
    useLlm: config.useLlm,
    hasLlmConfigured,
    onBookDeconstructed,
    setSelectedIds: selection.setSelectedIds,
  });
  const launch = useLaunchNovel({ isMountedRef, onLaunchFromBlueprint });

  const { pickDefaultSelection, setSelectedIds, setElementMapping } = selection;
  const { setGenreFocus, setFusionStyles, setStyleInput, setReferenceBookId, setSourceDrivenOnly } = config;
  const { setCustomCheckInput, setCustomCheckReport } = titleChecks;
  const { setFusionError } = generation;
  const { setLaunchModalState } = launch;

  // 切换作品或完成新立项时清理旧书查重与临时弹窗缓存
  useEffect(() => {
    setFusionError(null);
    setLaunchModalState(null);
    setCompanionSeedDecon(null);
  }, [project.id, resetVersion]);

  // Keep selectedIds valid when deconstructedBooks list changes
  useEffect(() => {
    const validIds = new Set(deconstructedBooks.map((book) => book.id));
    if (preselectedBookIds && preselectedBookIds.length > 0) {
      const matched = preselectedBookIds.filter((id) => validIds.has(id));
      if (matched.length > 0) {
        setSelectedIds(matched);
        // 重新带书进入融书台时，自动清空上一轮的题材、风格与槽位映射，彻底避免旧融书配置污染新书
        setGenreFocus('auto');
        setFusionStyles([]);
        setStyleInput('');
        setElementMapping({});
        setReferenceBookId(matched[0] ?? '');
        setSourceDrivenOnly(true);
        setFusionError(null);
        setCustomCheckInput('');
        setCustomCheckReport(null);
        onPreselectedBookIdsConsumed?.();
        return;
      }
    }
    setSelectedIds((prev) => {
      const kept = prev.filter((id) => validIds.has(id));
      if (kept.length === 0 && deconstructedBooks.length > 0) {
        return pickDefaultSelection(deconstructedBooks);
      }
      return kept;
    });
  }, [deconstructedBooks, onPreselectedBookIdsConsumed, pickDefaultSelection, preselectedBookIds]);

  return (
    <div className="p-6 max-w-[1520px] mx-auto space-y-5">
      <FusionStudioHeader
        deconstructedBooks={deconstructedBooks}
        fusionHistory={fusionHistory}
        activeBlueprint={activeBlueprint}
        onLaunchFromBlueprint={onLaunchFromBlueprint}
        setLaunchModalState={setLaunchModalState}
        onNavigateToFanqie={onNavigateToFanqie}
      />
      <FusionPipelineGuide
        deconstructedBooks={deconstructedBooks}
        fusionHistory={fusionHistory}
        activeBlueprint={activeBlueprint}
        onLaunchFromBlueprint={onLaunchFromBlueprint}
        setLaunchModalState={setLaunchModalState}
        onNavigateToWriter={onNavigateToWriter}
      />

      {/* Two-Column Workbench: 42% Left / 58% Right */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <FusionBookAssetsPanel
          deconstructedBooks={deconstructedBooks}
          selection={selection}
          config={config}
          importOwn={importOwn}
          onClearBooks={onClearBooks}
          onNavigateToFanqie={onNavigateToFanqie}
          setCompanionSeedDecon={setCompanionSeedDecon}
          onNotify={onNotify}
        />

        {/* Right Column (58%): Fusion Configurator + Blueprint Viewer */}
        <section className="w-full lg:w-[58%] space-y-5">
          <FusionConfigPanel
            config={config}
            selection={selection}
            generation={generation}
            titleChecks={titleChecks}
            deconstructedBooks={deconstructedBooks}
            hasLlmConfigured={hasLlmConfigured}
            project={project}
            onNotify={onNotify}
            setCompanionSeedDecon={setCompanionSeedDecon}
          />
          <BlueprintPreviewCard
            project={project}
            fusionHistory={fusionHistory}
            onLaunchFromBlueprint={onLaunchFromBlueprint}
            setLaunchModalState={setLaunchModalState}
            onRemoveBlueprint={onRemoveBlueprint}
            onClearBlueprints={onClearBlueprints}
            onSendToDeAi={onSendToDeAi}
            subTab={subTab}
            setSubTab={setSubTab}
            selection={selection}
            active={active}
            chapterFilter={chapterFilter}
            titleChecks={titleChecks}
            replacement={replacement}
            generation={generation}
            blueprintExport={blueprintExport}
          />
        </section>
      </div>

      <FusionStudioModals
        api={api}
        hasWrittenChapters={hasWrittenChapters}
        project={project}
        deconstructedBooks={deconstructedBooks}
        launch={launch}
        onLaunchFromBlueprint={onLaunchFromBlueprint}
        companionSeedDecon={companionSeedDecon}
        setCompanionSeedDecon={setCompanionSeedDecon}
        setSelectedIds={setSelectedIds}
        onBookDeconstructed={onBookDeconstructed}
        titleReports={titleChecks.titleReports}
        useLlm={config.useLlm}
        onNotify={onNotify}
      />
    </div>
  );
}
