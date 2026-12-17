import type { ReactElement } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { AppSettings, ChapterItem, DramaEpisode, NovelProject } from '@shared/types';
import { CharacterBiblePanel } from './videoDramaStudio/CharacterBiblePanel';
import { ComfyConnectionPanel } from './videoDramaStudio/ComfyConnectionPanel';
import { ComfyPresetPanel } from './videoDramaStudio/ComfyPresetPanel';
import { CustomWorkflowPanel } from './videoDramaStudio/CustomWorkflowPanel';
import { EmptyEpisodePanel } from './videoDramaStudio/EmptyEpisodePanel';
import { EpisodeSwitcherStrip } from './videoDramaStudio/EpisodeSwitcherStrip';
import { FinalPlayerPanel } from './videoDramaStudio/FinalPlayerPanel';
import { GeneratorActions } from './videoDramaStudio/GeneratorActions';
import { GeneratorCustomScript } from './videoDramaStudio/GeneratorCustomScript';
import { GeneratorOptions } from './videoDramaStudio/GeneratorOptions';
import { GeneratorSourceRow } from './videoDramaStudio/GeneratorSourceRow';
import { OfflineComfyGuide } from './videoDramaStudio/OfflineComfyGuide';
import { ShotListPanel } from './videoDramaStudio/ShotListPanel';
import { useVideoDramaStudio } from './videoDramaStudio/useVideoDramaStudio';
import { VideoDramaHeader } from './videoDramaStudio/VideoDramaHeader';
import { VideoDramaSubTabs } from './videoDramaStudio/VideoDramaSubTabs';

export interface VideoDramaStudioViewProps {
  api: DesktopApi;
  project: NovelProject;
  chapters: ChapterItem[];
  episodes: DramaEpisode[];
  settings: AppSettings;
  hasLlmConfigured: boolean;
  resetVersion?: number;
  initialChapterId?: string | null;
  onInitialChapterConsumed?: () => void;
  onEpisodesUpdated: (episodes: DramaEpisode[]) => void;
  onSettingsSaved: (settings: AppSettings) => void;
  onRunningStateChange?: (info: { active: boolean; label: string } | null) => void;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export function VideoDramaStudioView(props: VideoDramaStudioViewProps): ReactElement {
  const {
    subTab,
    setSubTab,
    comfyDraft,
    setComfyDraft,
    health,
    checkingHealth,
    savingConfig,
    sourceMode,
    setSourceMode,
    selectedChapterId,
    setSelectedChapterId,
    customTitle,
    setCustomTitle,
    customScript,
    setCustomScript,
    shotCount,
    setShotCount,
    aspectRatio,
    setAspectRatio,
    visualStyle,
    setVisualStyle,
    renderEngine,
    setRenderEngine,
    useLlmStoryboard,
    setUseLlmStoryboard,
    enableTts,
    setEnableTts,
    enableSubtitleBurn,
    setEnableSubtitleBurn,
    activeEpisode,
    setActiveEpisodeId,
    shotsDirty,
    savingShots,
    displayedShots,
    mediaCacheKey,
    renderingShotId,
    copiedShotId,
    updateShotField,
    composingVideo,
    progress,
    runningPipeline,
    generatingStoryboard,
    finalVideoUrl,
    openVideoOutputDir,
    openExternalUrl,
    busy,
    handleCheckHealth,
    handleRunOneClick,
    handleGenerateStoryboardOnly,
    handleCancelJob,
    handleLaunchLocalComfy,
    handleSaveComfyConfig,
    handleImportWorkflowJson,
    handleSaveShotEdits,
    handleComposeOnly,
    handleRenderSingleShot,
    handleCopyShotComfyJson,
    handleExportSrt,
    handleExportScriptMd,
    handleExportComfyWorkflowJson,
    handleDeleteEpisode,
  } = useVideoDramaStudio(props);
  const { episodes, chapters, hasLlmConfigured } = props;

  return (
    <div className="p-6 max-w-[1540px] mx-auto space-y-5">
      <VideoDramaHeader
        episodes={episodes}
        checkingHealth={checkingHealth}
        health={health}
        handleCheckHealth={handleCheckHealth}
        activeEpisode={activeEpisode}
        openVideoOutputDir={openVideoOutputDir}
      />
      <VideoDramaSubTabs subTab={subTab} setSubTab={setSubTab} comfyDraft={comfyDraft} />

      {subTab === 'workbench' ? (
        <div className="space-y-5">
          {/* Top One-Click Generator Config Card */}
          <section className="p-4 rounded-2xl bg-surface border border-border space-y-4">
            <GeneratorSourceRow
              sourceMode={sourceMode}
              setSourceMode={setSourceMode}
              selectedChapterId={selectedChapterId}
              setSelectedChapterId={setSelectedChapterId}
              chapters={chapters}
              renderEngine={renderEngine}
              setRenderEngine={setRenderEngine}
            />
            {sourceMode === 'custom' && (
              <GeneratorCustomScript
                customTitle={customTitle}
                setCustomTitle={setCustomTitle}
                customScript={customScript}
                setCustomScript={setCustomScript}
              />
            )}
            {/* Style / Aspect / ShotCount / Audio Options */}
            <GeneratorOptions
              aspectRatio={aspectRatio}
              setAspectRatio={setAspectRatio}
              visualStyle={visualStyle}
              setVisualStyle={setVisualStyle}
              shotCount={shotCount}
              setShotCount={setShotCount}
              useLlmStoryboard={useLlmStoryboard}
              setUseLlmStoryboard={setUseLlmStoryboard}
              hasLlmConfigured={hasLlmConfigured}
              enableTts={enableTts}
              setEnableTts={setEnableTts}
              enableSubtitleBurn={enableSubtitleBurn}
              setEnableSubtitleBurn={setEnableSubtitleBurn}
            />
            {/* Helpful Guide when ComfyUI Engine is selected while ComfyUI is offline */}
            {renderEngine === 'comfyui' && health && !health.connected && (
              <OfflineComfyGuide
                busy={busy}
                checkingHealth={checkingHealth}
                comfyDraft={comfyDraft}
                health={health}
                handleRunOneClick={handleRunOneClick}
                handleCheckHealth={handleCheckHealth}
                handleLaunchLocalComfy={handleLaunchLocalComfy}
                openExternalUrl={openExternalUrl}
              />
            )}
            <GeneratorActions
              busy={busy}
              runningPipeline={runningPipeline}
              generatingStoryboard={generatingStoryboard}
              activeEpisode={activeEpisode}
              handleRunOneClick={handleRunOneClick}
              handleGenerateStoryboardOnly={handleGenerateStoryboardOnly}
              handleCancelJob={handleCancelJob}
              renderEngine={renderEngine}
              comfyDraft={comfyDraft}
              composingVideo={composingVideo}
              renderingShotId={renderingShotId}
              progress={progress}
            />
          </section>

          {/* Episode Switcher Strip */}
          {episodes.length > 0 && (
            <EpisodeSwitcherStrip
              episodes={episodes}
              activeEpisode={activeEpisode}
              setActiveEpisodeId={setActiveEpisodeId}
              handleDeleteEpisode={handleDeleteEpisode}
            />
          )}

          {/* Main 2-Column Studio Body */}
          {!activeEpisode ? (
            <EmptyEpisodePanel
              busy={busy}
              handleRunOneClick={handleRunOneClick}
              setSubTab={setSubTab}
            />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Left 7 Cols: Editable Director Storyboard Shot Cards */}
              <ShotListPanel
                activeEpisode={activeEpisode}
                displayedShots={displayedShots}
                shotsDirty={shotsDirty}
                savingShots={savingShots}
                busy={busy}
                composingVideo={composingVideo}
                mediaCacheKey={mediaCacheKey}
                renderingShotId={renderingShotId}
                copiedShotId={copiedShotId}
                handleSaveShotEdits={handleSaveShotEdits}
                handleComposeOnly={handleComposeOnly}
                handleRenderSingleShot={handleRenderSingleShot}
                handleCopyShotComfyJson={handleCopyShotComfyJson}
                updateShotField={updateShotField}
              />
              {/* Right 5 Cols: Sticky Final MP4 Player, Export Actions & Character Consistency Bible */}
              <aside className="xl:col-span-5 space-y-4 xl:sticky xl:top-4">
                <FinalPlayerPanel
                  activeEpisode={activeEpisode}
                  finalVideoUrl={finalVideoUrl}
                  openVideoOutputDir={openVideoOutputDir}
                  handleExportSrt={handleExportSrt}
                  handleExportScriptMd={handleExportScriptMd}
                  handleExportComfyWorkflowJson={handleExportComfyWorkflowJson}
                />
                {/* Character Visual Consistency Bible */}
                <CharacterBiblePanel activeEpisode={activeEpisode} />
              </aside>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Tab 2: ComfyUI Server, 5 Built-in Workflow Presets, Custom API JSON & TTS */}
          {/* Connection Panel */}
          <ComfyConnectionPanel
            comfyDraft={comfyDraft}
            setComfyDraft={setComfyDraft}
            checkingHealth={checkingHealth}
            health={health}
            handleCheckHealth={handleCheckHealth}
            handleLaunchLocalComfy={handleLaunchLocalComfy}
            openExternalUrl={openExternalUrl}
            setRenderEngine={setRenderEngine}
            setSubTab={setSubTab}
          />
          {/* 5 Built-in ComfyUI Workflow Presets */}
          <ComfyPresetPanel comfyDraft={comfyDraft} setComfyDraft={setComfyDraft} health={health} />
          {/* Custom ComfyUI API Workflow JSON Editor */}
          <CustomWorkflowPanel
            comfyDraft={comfyDraft}
            setComfyDraft={setComfyDraft}
            handleImportWorkflowJson={handleImportWorkflowJson}
            handleSaveComfyConfig={handleSaveComfyConfig}
            savingConfig={savingConfig}
            setSubTab={setSubTab}
          />
        </div>
      )}
    </div>
  );
}
