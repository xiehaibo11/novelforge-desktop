import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { ComfyUiConfig, DramaEpisode, DramaShot } from '@shared/types';
import { buildComfyWorkflowPrompt, DRAMA_ASPECT_DIMENSIONS } from '@shared/comfyuiPresets';
import { buildSrtClientPreview, buildStoryboardMarkdownExport } from './videoDramaHelpers';

export interface VideoExportsOptions {
  readonly api: DesktopApi;
  readonly activeEpisode: DramaEpisode | null;
  readonly comfyDraft: ComfyUiConfig;
  readonly setCopiedShotId: Dispatch<SetStateAction<string | null>>;
  readonly isMountedRef: MutableRefObject<boolean>;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export interface VideoExports {
  readonly handleCopyShotComfyJson: (shot: DramaShot) => Promise<void>;
  readonly handleExportSrt: () => Promise<void>;
  readonly handleExportScriptMd: () => Promise<void>;
  readonly handleExportComfyWorkflowJson: () => Promise<void>;
}

/** 字幕、分镜脚本与 ComfyUI 工作流的复制与导出。 */
export function useVideoExports(options: VideoExportsOptions): VideoExports {
  const { api, activeEpisode, comfyDraft, setCopiedShotId, isMountedRef, onNotify } = options;

  async function handleCopyShotComfyJson(shot: DramaShot): Promise<void> {
    if (!activeEpisode) return;
    try {
      const dims = DRAMA_ASPECT_DIMENSIONS[activeEpisode.aspectRatio];
      const isWan =
        comfyDraft.activePresetId === 'wan22-t2v' || comfyDraft.activePresetId === 'wan21-i2v';
      const graph = buildComfyWorkflowPrompt(
        comfyDraft.activePresetId,
        { customWorkflowJson: comfyDraft.customWorkflowJson, aspectRatio: activeEpisode.aspectRatio },
        {
          prompt: shot.visualPromptEn,
          negativePrompt: shot.negativePrompt,
          seed: shot.seed,
          width: isWan ? dims.wanWidth : dims.renderWidth,
          height: isWan ? dims.wanHeight : dims.renderHeight,
          steps: comfyDraft.steps,
          cfg: comfyDraft.cfg,
          fps: comfyDraft.fps,
          frames: comfyDraft.videoFrames,
          checkpointName: comfyDraft.checkpointName,
          unetName: comfyDraft.unetName,
        },
      );
      await navigator.clipboard.writeText(JSON.stringify(graph, null, 2));
      setCopiedShotId(shot.id);
      onNotify(`已复制第 ${shot.shotNo} 镜的 ComfyUI API Workflow JSON`, 'success');
      setTimeout(() => {
        if (isMountedRef.current) setCopiedShotId(null);
      }, 1800);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : '生成 ComfyUI JSON 失败', 'error');
    }
  }

  async function handleExportSrt(): Promise<void> {
    if (!activeEpisode) return;
    const safeTitle = activeEpisode.title.replace(/[\\/:*?"<>|《》]/g, '').trim() || 'drama';
    const res = await api.exportTextFile({
      defaultFileName: `${safeTitle}.srt`,
      content: buildSrtClientPreview(activeEpisode.shots),
      extension: 'srt',
    });
    if (res.ok && res.data) {
      onNotify(`SRT 字幕已导出：${res.data.savedPath}`, 'success');
    } else if (!res.ok) {
      onNotify(`导出失败：${res.error.message}`, 'error');
    }
  }

  async function handleExportScriptMd(): Promise<void> {
    if (!activeEpisode) return;
    const safeTitle = activeEpisode.title.replace(/[\\/:*?"<>|《》]/g, '').trim() || 'drama';
    const res = await api.exportTextFile({
      defaultFileName: `${safeTitle}-短剧分镜脚本.md`,
      content: buildStoryboardMarkdownExport(activeEpisode),
      extension: 'md',
    });
    if (res.ok && res.data) {
      onNotify(`导演分镜脚本已导出：${res.data.savedPath}`, 'success');
    } else if (!res.ok) {
      onNotify(`导出失败：${res.error.message}`, 'error');
    }
  }

  async function handleExportComfyWorkflowJson(): Promise<void> {
    if (!activeEpisode || activeEpisode.shots.length === 0) return;
    try {
      const firstShot = activeEpisode.shots[0];
      const dims = DRAMA_ASPECT_DIMENSIONS[activeEpisode.aspectRatio];
      const isWan =
        comfyDraft.activePresetId === 'wan22-t2v' || comfyDraft.activePresetId === 'wan21-i2v';
      const graph = buildComfyWorkflowPrompt(
        comfyDraft.activePresetId,
        { customWorkflowJson: comfyDraft.customWorkflowJson, aspectRatio: activeEpisode.aspectRatio },
        {
          prompt: firstShot.visualPromptEn,
          negativePrompt: firstShot.negativePrompt,
          seed: firstShot.seed,
          width: isWan ? dims.wanWidth : dims.renderWidth,
          height: isWan ? dims.wanHeight : dims.renderHeight,
          steps: comfyDraft.steps,
          cfg: comfyDraft.cfg,
          fps: comfyDraft.fps,
          frames: comfyDraft.videoFrames,
          checkpointName: comfyDraft.checkpointName,
          unetName: comfyDraft.unetName,
        },
      );
      const safeTitle = activeEpisode.title.replace(/[\\/:*?"<>|《》]/g, '').trim() || 'comfyui';
      const res = await api.exportTextFile({
        defaultFileName: `${safeTitle}-comfyui-api-workflow.json`,
        content: JSON.stringify(graph, null, 2),
        extension: 'json',
      });
      if (res.ok && res.data) {
        onNotify(`ComfyUI API 工作流 JSON 已导出：${res.data.savedPath}`, 'success');
      } else if (!res.ok) {
        onNotify(`导出失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : '导出工作流 JSON 失败', 'error');
    }
  }

  return {
    handleCopyShotComfyJson,
    handleExportSrt,
    handleExportScriptMd,
    handleExportComfyWorkflowJson,
  };
}
