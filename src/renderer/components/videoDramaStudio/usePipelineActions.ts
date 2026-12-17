import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type {
  AppSettings,
  ComfyUiConfig,
  ComfyUiHealthStatus,
  DramaAspectRatio,
  DramaEpisode,
  DramaRenderEngine,
  DramaVisualStyle,
  NovelProject,
  VideoPipelineProgressEvent,
} from '@shared/types';
import type { SourceMode } from './constants';

export interface PipelineActionsOptions {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly settings: AppSettings;
  readonly comfyDraft: ComfyUiConfig;
  readonly health: ComfyUiHealthStatus | null;
  readonly activeEpisode: DramaEpisode | null;
  readonly shotsDirty: boolean;
  readonly sourceMode: SourceMode;
  readonly customTitle: string;
  readonly customScript: string;
  readonly selectedChapterId: string;
  readonly shotCount: number;
  readonly aspectRatio: DramaAspectRatio;
  readonly visualStyle: DramaVisualStyle;
  readonly renderEngine: DramaRenderEngine;
  readonly setRenderEngine: Dispatch<SetStateAction<DramaRenderEngine>>;
  readonly useLlmStoryboard: boolean;
  readonly hasLlmConfigured: boolean;
  readonly enableTts: boolean;
  readonly enableSubtitleBurn: boolean;
  readonly isMountedRef: MutableRefObject<boolean>;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
  readonly onSettingsSaved: (settings: AppSettings) => void;
  readonly upsertEpisodeLocal: (ep: DramaEpisode) => boolean;
  readonly handleSaveShotEdits: () => Promise<boolean>;
  readonly setGeneratingStoryboard: Dispatch<SetStateAction<boolean>>;
  readonly setRunningPipeline: Dispatch<SetStateAction<boolean>>;
  readonly setProgress: Dispatch<SetStateAction<VideoPipelineProgressEvent | null>>;
}

export interface PipelineActions {
  readonly handleGenerateStoryboardOnly: () => Promise<void>;
  readonly handleRunOneClick: (useCurrentEpisode: boolean, engineOverride?: DramaRenderEngine) => Promise<void>;
}

/** 一键生产与仅生成分镜两条主流程。 */
export function usePipelineActions(options: PipelineActionsOptions): PipelineActions {
  const {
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
  } = options;

  async function handleGenerateStoryboardOnly(): Promise<void> {
    if (sourceMode === 'custom' && customScript.trim().length < 10) {
      onNotify('请先输入至少 10 字的短剧剧情或小说段落', 'error');
      return;
    }
    setGeneratingStoryboard(true);
    try {
      const res = await api.generateDramaStoryboard({
        ...(sourceMode === 'chapter' && selectedChapterId ? { chapterId: selectedChapterId } : {}),
        ...(sourceMode === 'custom'
          ? {
              customTitle: customTitle.trim() || `${project.title.replace(/^《|》$/g, '')} · 短剧`,
              customScript: customScript.trim(),
            }
          : {}),
        shotCount,
        aspectRatio,
        visualStyle,
        useLlm: useLlmStoryboard && hasLlmConfigured,
      });
      if (!isMountedRef.current) return;
      if (res.ok) {
        if (!upsertEpisodeLocal(res.data)) {
          onNotify('已切换到其他作品，分镜已保存到原作品', 'info');
          return;
        }
        onNotify(
          `已生成 ${res.data.shots.length} 镜短剧脚本与角色一致性圣经（预计 ${res.data.totalDurationSec} 秒）`,
          'success',
        );
      } else {
        onNotify(`分镜生成失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setGeneratingStoryboard(false);
      }
    }
  }

  async function handleRunOneClick(
    useCurrentEpisode: boolean,
    engineOverride?: DramaRenderEngine,
  ): Promise<void> {
    if (shotsDirty) {
      const saved = await handleSaveShotEdits();
      if (!saved) return;
    }
    const effectiveEngine = engineOverride ?? renderEngine;
    if (engineOverride && engineOverride !== renderEngine) {
      setRenderEngine(engineOverride);
    }
    if (effectiveEngine === 'comfyui' && health && !health.connected) {
      onNotify(
        '本机 ComfyUI 尚未启动，请点下方「用本地预览引擎一键成片」立即体验，或前往 ComfyUI 配置页下载/连接服务',
        'error',
      );
      return;
    }
    if (!useCurrentEpisode && sourceMode === 'custom' && customScript.trim().length < 10) {
      onNotify('请先输入短剧剧情脚本或切换为按小说章节生成', 'error');
      return;
    }

    // Persist latest ComfyUI config silently before running
    const latestSettings: AppSettings = {
      ...settings,
      comfyui: {
        ...comfyDraft,
        aspectRatio,
        visualStyle,
        enableSubtitleBurn,
      },
    };
    const saveRes = await api.saveSettings(latestSettings);
    if (saveRes.ok && isMountedRef.current) {
      onSettingsSaved(saveRes.data);
    }

    setRunningPipeline(true);
    setProgress({
      episodeId: useCurrentEpisode && activeEpisode ? activeEpisode.id : 'pending',
      stage: 'storyboard',
      totalShots: useCurrentEpisode && activeEpisode ? activeEpisode.shots.length : shotCount,
      percent: 4,
      message: '正在启动 AI 短剧一键生产工作流…',
    });

    try {
      const res = await api.runDramaOneClick({
        ...(useCurrentEpisode && activeEpisode ? { episodeId: activeEpisode.id } : {}),
        ...(sourceMode === 'chapter' && selectedChapterId ? { chapterId: selectedChapterId } : {}),
        ...(sourceMode === 'custom'
          ? {
              customTitle: customTitle.trim() || `${project.title.replace(/^《|》$/g, '')} · 短剧`,
              customScript: customScript.trim(),
            }
          : {}),
        shotCount,
        aspectRatio,
        visualStyle,
        engine: effectiveEngine,
        useLlm: useLlmStoryboard && hasLlmConfigured,
        enableTts,
        enableSubtitleBurn,
      });
      if (!isMountedRef.current) return;
      if (res.ok) {
        if (!upsertEpisodeLocal(res.data)) {
          onNotify('已切换到其他作品，短剧成片已保存到原作品', 'info');
          return;
        }
        onNotify(
          `🎉 短剧成片已生成！共 ${res.data.shots.length} 镜 · ${res.data.totalDurationSec} 秒，可在右侧直接播放或打开输出目录`,
          'success',
        );
      } else {
        onNotify(`一键成片中止：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setRunningPipeline(false);
      }
    }
  }

  return { handleGenerateStoryboardOnly, handleRunOneClick };
}
