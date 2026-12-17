import { useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { AppSettings, ChapterItem, DramaEpisode, DramaShot, NovelProject } from '@shared/types';
import type { StudioSubTab } from './constants';
import { toMediaUrl } from './videoDramaHelpers';
import { useComfyConfigActions } from './useComfyConfigActions';
import type { ComfyConfigActions } from './useComfyConfigActions';
import { useComfyConfigState } from './useComfyConfigState';
import type { ComfyConfigState } from './useComfyConfigState';
import { useComfyHealth } from './useComfyHealth';
import type { ComfyHealthState } from './useComfyHealth';
import { useEpisodeEditState } from './useEpisodeEditState';
import type { EpisodeEditState } from './useEpisodeEditState';
import { usePipelineActions } from './usePipelineActions';
import type { PipelineActions } from './usePipelineActions';
import { usePipelineState } from './usePipelineState';
import type { PipelineState } from './usePipelineState';
import { useShotActions } from './useShotActions';
import type { ShotActions } from './useShotActions';
import { useStoryboardForm } from './useStoryboardForm';
import type { StoryboardFormState } from './useStoryboardForm';
import { useVideoDramaSync } from './useVideoDramaSync';
import { useVideoExports } from './useVideoExports';
import type { VideoExports } from './useVideoExports';

/** 视图入口的全部输入，与 VideoDramaStudioViewProps 一致。 */
export interface VideoDramaStudioOptions {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly chapters: ChapterItem[];
  readonly episodes: DramaEpisode[];
  readonly settings: AppSettings;
  readonly hasLlmConfigured: boolean;
  readonly resetVersion?: number;
  readonly initialChapterId?: string | null;
  readonly onInitialChapterConsumed?: () => void;
  readonly onEpisodesUpdated: (episodes: DramaEpisode[]) => void;
  readonly onSettingsSaved: (settings: AppSettings) => void;
  readonly onRunningStateChange?: (info: { active: boolean; label: string } | null) => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export type VideoDramaStudioModel = ComfyConfigState &
  StoryboardFormState &
  EpisodeEditState &
  PipelineState &
  ComfyHealthState &
  ShotActions &
  PipelineActions &
  ComfyConfigActions &
  VideoExports & {
    readonly subTab: StudioSubTab;
    readonly setSubTab: Dispatch<SetStateAction<StudioSubTab>>;
    readonly activeEpisode: DramaEpisode | null;
    readonly busy: boolean;
    readonly finalVideoUrl: string | null;
    readonly displayedShots: DramaShot[];
    readonly openVideoOutputDir: (dirPath?: string) => Promise<unknown>;
    readonly openExternalUrl: (url: string) => Promise<unknown>;
  };

/** 短剧工坊全部状态与动作的组合；hook 调用顺序与原视图一致，不可调换。 */
export function useVideoDramaStudio(options: VideoDramaStudioOptions): VideoDramaStudioModel {
  const {
    api,
    project,
    chapters,
    episodes,
    settings,
    hasLlmConfigured,
    resetVersion = 0,
    initialChapterId,
    onInitialChapterConsumed,
    onEpisodesUpdated,
    onSettingsSaved,
    onRunningStateChange,
    onNotify,
  } = options;

  const isMountedRef = useRef<boolean>(true);
  const projectIdRef = useRef<string>(project.id);
  projectIdRef.current = project.id;

  const [subTab, setSubTab] = useState<StudioSubTab>('workbench');
  const {
    comfyDraft,
    setComfyDraft,
    health,
    setHealth,
    checkingHealth,
    setCheckingHealth,
    savingConfig,
    setSavingConfig,
  } = useComfyConfigState(settings);
  const {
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
  } = useStoryboardForm({ chapters, initialChapterId, hasLlmConfigured, settings });
  const {
    activeEpisodeId,
    editingShots,
    setActiveEpisodeId,
    setEditingShots,
    shotsDirty,
    setShotsDirty,
    savingShots,
    setSavingShots,
    copiedShotId,
    setCopiedShotId,
    updateShotField,
  } = useEpisodeEditState(episodes);
  const {
    runningPipeline,
    setRunningPipeline,
    generatingStoryboard,
    setGeneratingStoryboard,
    composingVideo,
    setComposingVideo,
    renderingShotId,
    setRenderingShotId,
    progress,
    setProgress,
    mediaCacheKey,
    setMediaCacheKey,
  } = usePipelineState();
  const activeEpisode = useVideoDramaSync({
    api,
    project,
    resetVersion,
    settings,
    chapters,
    episodes,
    initialChapterId,
    onInitialChapterConsumed,
    onEpisodesUpdated,
    onRunningStateChange,
    isMountedRef,
    projectIdRef,
    runningPipeline,
    composingVideo,
    renderingShotId,
    progress,
    selectedChapterId,
    activeEpisodeId,
    setComfyDraft,
    setSourceMode,
    setCustomTitle,
    setCustomScript,
    setProgress,
    setSelectedChapterId,
    setActiveEpisodeId,
    setEditingShots,
    setShotsDirty,
    setMediaCacheKey,
  });
  const { handleCheckHealth } = useComfyHealth({
    api,
    isMountedRef,
    comfyDraft,
    setComfyDraft,
    setHealth,
    setCheckingHealth,
    setRenderEngine,
    onNotify,
  });
  const busy = runningPipeline || generatingStoryboard || composingVideo || renderingShotId !== null;
  const {
    upsertEpisodeLocal,
    handleSaveShotEdits,
    handleRenderSingleShot,
    handleComposeOnly,
    handleCancelJob,
    handleDeleteEpisode,
  } = useShotActions({
    api,
    activeEpisode,
    episodes,
    editingShots,
    shotsDirty,
    renderEngine,
    enableTts,
    enableSubtitleBurn,
    isMountedRef,
    projectIdRef,
    busy,
    onNotify,
    onEpisodesUpdated,
    setActiveEpisodeId,
    setMediaCacheKey,
    setSavingShots,
    setShotsDirty,
    setRenderingShotId,
    setComposingVideo,
  });
  const { handleGenerateStoryboardOnly, handleRunOneClick } = usePipelineActions({
    api,
    project,
    settings,
    comfyDraft,
    health,
    activeEpisode,
    shotsDirty,
    sourceMode,
    customTitle,
    customScript,
    selectedChapterId,
    shotCount,
    aspectRatio,
    visualStyle,
    renderEngine,
    setRenderEngine,
    useLlmStoryboard,
    hasLlmConfigured,
    enableTts,
    enableSubtitleBurn,
    isMountedRef,
    onNotify,
    onSettingsSaved,
    upsertEpisodeLocal,
    handleSaveShotEdits,
    setGeneratingStoryboard,
    setRunningPipeline,
    setProgress,
  });
  const { handleLaunchLocalComfy, handleSaveComfyConfig, handleImportWorkflowJson } =
    useComfyConfigActions({
      api,
      isMountedRef,
      settings,
      comfyDraft,
      aspectRatio,
      visualStyle,
      enableSubtitleBurn,
      setComfyDraft,
      setSavingConfig,
      onSettingsSaved,
      onNotify,
    });
  const {
    handleCopyShotComfyJson,
    handleExportSrt,
    handleExportScriptMd,
    handleExportComfyWorkflowJson,
  } = useVideoExports({ api, activeEpisode, comfyDraft, setCopiedShotId, isMountedRef, onNotify });

  const finalVideoUrl = toMediaUrl(activeEpisode?.finalVideoPath, mediaCacheKey);
  const displayedShots = editingShots ?? activeEpisode?.shots ?? [];
  const openVideoOutputDir = (dirPath?: string): Promise<unknown> => api.openVideoOutputDir(dirPath);
  const openExternalUrl = (url: string): Promise<unknown> => api.openExternalUrl(url);

  return {
    subTab, setSubTab, comfyDraft, setComfyDraft, health, setHealth, checkingHealth, setCheckingHealth,
    savingConfig, setSavingConfig, sourceMode, setSourceMode, selectedChapterId, setSelectedChapterId,
    customTitle, setCustomTitle, customScript, setCustomScript, shotCount, setShotCount,
    aspectRatio, setAspectRatio, visualStyle, setVisualStyle, renderEngine, setRenderEngine,
    useLlmStoryboard, setUseLlmStoryboard, enableTts, setEnableTts, enableSubtitleBurn, setEnableSubtitleBurn,
    activeEpisodeId, setActiveEpisodeId, editingShots, setEditingShots, shotsDirty, setShotsDirty,
    savingShots, setSavingShots, copiedShotId, setCopiedShotId, updateShotField,
    runningPipeline, setRunningPipeline, generatingStoryboard, setGeneratingStoryboard,
    composingVideo, setComposingVideo, renderingShotId, setRenderingShotId, progress, setProgress,
    mediaCacheKey, setMediaCacheKey, activeEpisode, handleCheckHealth,
    upsertEpisodeLocal, handleSaveShotEdits, handleRenderSingleShot, handleComposeOnly,
    handleCancelJob, handleDeleteEpisode, handleGenerateStoryboardOnly, handleRunOneClick,
    handleLaunchLocalComfy, handleSaveComfyConfig, handleImportWorkflowJson,
    handleCopyShotComfyJson, handleExportSrt, handleExportScriptMd, handleExportComfyWorkflowJson,
    busy, finalVideoUrl, displayedShots, openVideoOutputDir, openExternalUrl,
  };
}
