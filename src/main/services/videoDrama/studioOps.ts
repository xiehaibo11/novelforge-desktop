import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_COMFYUI_CONFIG } from '../../../shared/constants';
import type {
  ComfyUiConfig,
  ComfyUiHealthStatus,
  DramaEpisode,
  DramaStoryboardRequest,
} from '../../../shared/types';
import type { VideoDramaContext } from './context';
import { findExecutable } from './ffmpegTools';
import { generateDramaStoryboard } from './storyboardGenerate';

export async function getComfyConfig(ctx: VideoDramaContext): Promise<ComfyUiConfig> {
  const settings = await ctx.storage.getSettings();
  return {
    ...DEFAULT_COMFYUI_CONFIG,
    ...(settings.comfyui ?? {}),
  };
}

export function getVideoStudioRootDir(ctx: VideoDramaContext): string {
  return path.join(ctx.storage.getDataDir(), 'video-studio');
}

export function getEpisodeDir(ctx: VideoDramaContext, episodeId: string): string {
  const safeId = episodeId.replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(getVideoStudioRootDir(ctx), safeId || 'episode');
}

export async function detectLocalComfyInstall(): Promise<string | undefined> {
  const home = os.homedir();
  const candidates = [
    '/Applications/ComfyUI.app',
    path.join(home, 'Applications', 'ComfyUI.app'),
    path.join(home, 'ComfyUI', 'main.py'),
    path.join(home, 'Documents', 'ComfyUI', 'main.py'),
    path.join(home, 'Downloads', 'ComfyUI', 'main.py'),
  ];
  for (const candidate of candidates) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // continue
    }
  }
  return undefined;
}

export async function checkComfyHealth(ctx: VideoDramaContext, overrideConfig?: ComfyUiConfig): Promise<ComfyUiHealthStatus> {
  const config = overrideConfig
    ? { ...DEFAULT_COMFYUI_CONFIG, ...overrideConfig }
    : await getComfyConfig(ctx);
  const [ffmpegBin, sayBin, localInstallPath] = await Promise.all([
    findExecutable('ffmpeg'),
    process.platform === 'darwin' ? findExecutable('say') : Promise.resolve(null),
    detectLocalComfyInstall(),
  ]);
  return ctx.comfyClient.probeHealth(config, {
    ffmpegAvailable: Boolean(ffmpegBin),
    ttsAvailable: Boolean(sayBin),
    ...(localInstallPath ? { localInstallPath } : {}),
  });
}

export async function cancelActiveComfyJob(ctx: VideoDramaContext): Promise<{ cancelled: boolean }> {
  const ctrl = ctx.activeJob.controller;
  if (!ctrl) {
    return { cancelled: false };
  }
  ctrl.abort();
  const config = await getComfyConfig(ctx);
  await ctx.comfyClient.interrupt(config);
  return { cancelled: true };
}

export async function createStoryboard(ctx: VideoDramaContext, req: DramaStoryboardRequest): Promise<DramaEpisode> {
  const workspace = await ctx.storage.loadWorkspace();
  const chapter = req.chapterId
    ? workspace.chapters.find((c) => c.id === req.chapterId)
    : workspace.chapters[0];
  const episode = await generateDramaStoryboard(
    req,
    {
      project: workspace.project,
      chapter,
      characters: workspace.characters,
    },
    ctx.getLlmConfig,
  );
  const saved = await ctx.storage.upsertDramaEpisode(episode);
  return saved.find((ep) => ep.id === episode.id) ?? episode;
}
