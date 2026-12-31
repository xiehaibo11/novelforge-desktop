import { getPlatform } from '../../platform';
import * as path from '../../platform/path';
import {
  buildComfyWorkflowPrompt,
  DRAMA_ASPECT_DIMENSIONS,
} from '../../../shared/comfyuiPresets';
import type {
  ComfyUiConfig,
  DramaEpisode,
  DramaRenderEngine,
  DramaRenderShotRequest,
  DramaShot,
  VideoPipelineProgressEvent,
} from '../../../shared/types';
import type { VideoDramaContext } from './context';
import { findExecutable } from './ffmpegTools';
import { renderLocalStoryboardImage } from './localRender';
import { getComfyConfig, getEpisodeDir } from './studioOps';

export async function renderSingleShotInternal(
  ctx: VideoDramaContext,
  opts: {
    readonly episode: DramaEpisode;
    readonly shot: DramaShot;
    readonly engine: DramaRenderEngine;
    readonly config: ComfyUiConfig;
    readonly signal?: AbortSignal;
    readonly onStatus?: (text: string) => void;
  },
): Promise<DramaShot> {
  const { episode, shot, engine, config, signal, onStatus } = opts;
  const episodeDir = getEpisodeDir(ctx, episode.id);
  const shotsDir = path.join(episodeDir, 'shots');
  await getPlatform().fs.mkdir(shotsDir);
  const filePrefix = `shot_${String(shot.shotNo).padStart(2, '0')}_${shot.seed}`;

  if (engine === 'local-storyboard') {
    onStatus?.(`正在生成第 ${shot.shotNo} 镜高清故事板画面…`);
    const ffmpegBin = await findExecutable('ffmpeg');
    const localImgPath = path.join(shotsDir, `${filePrefix}.png`);
    await renderLocalStoryboardImage(ctx, episode, shot, localImgPath, ffmpegBin);
    return {
      ...shot,
      status: 'done',
      mediaKind: 'image',
      mediaPath: localImgPath,
      errorMessage: undefined,
    };
  }

  // Real ComfyUI execution
  const dims = DRAMA_ASPECT_DIMENSIONS[episode.aspectRatio];
  const isWanPreset =
    config.activePresetId === 'wan22-t2v' || config.activePresetId === 'wan21-i2v';
  const renderWidth = isWanPreset ? dims.wanWidth : dims.renderWidth;
  const renderHeight = isWanPreset ? dims.wanHeight : dims.renderHeight;

  let uploadedImageName: string | undefined;
  if (config.activePresetId === 'wan21-i2v') {
    let refImgPath = shot.mediaKind === 'image' ? shot.mediaPath : undefined;
    if (!refImgPath) {
      onStatus?.(`第 ${shot.shotNo} 镜为 I2V 图生视频，先生成首帧参考图并上传至 ComfyUI…`);
      const ffmpegBin = await findExecutable('ffmpeg');
      refImgPath = path.join(shotsDir, `${filePrefix}_ref.png`);
      await renderLocalStoryboardImage(ctx, episode, shot, refImgPath, ffmpegBin);
    }
    uploadedImageName = await ctx.comfyClient.uploadImage(
      config,
      refImgPath,
      `${filePrefix}_ref.png`,
      signal,
    );
  }

  const graph = buildComfyWorkflowPrompt(
    config.activePresetId,
    { customWorkflowJson: config.customWorkflowJson, aspectRatio: episode.aspectRatio },
    {
      prompt: shot.visualPromptEn,
      negativePrompt: shot.negativePrompt,
      seed: shot.seed,
      width: renderWidth,
      height: renderHeight,
      steps: config.steps,
      cfg: config.cfg,
      fps: config.fps,
      frames: config.videoFrames,
      checkpointName: config.checkpointName,
      unetName: config.unetName,
      uploadedImageName,
    },
  );

  const runResult = await ctx.comfyClient.executeWorkflow({
    config,
    graph,
    outputDir: shotsDir,
    filePrefix,
    signal,
    onStatus,
  });

  return {
    ...shot,
    status: 'done',
    mediaKind: runResult.output.kind,
    mediaPath: runResult.output.localPath,
    comfyPromptId: runResult.promptId,
    errorMessage: undefined,
  };
}

export async function renderSingleShot(
  ctx: VideoDramaContext,
  req: DramaRenderShotRequest,
  onProgress?: (event: VideoPipelineProgressEvent) => void,
): Promise<DramaEpisode> {
  const episodes = await ctx.storage.getDramaEpisodes();
  const episode = episodes.find((ep) => ep.id === req.episodeId);
  if (!episode) {
    throw new Error('未找到对应的短剧分集，请先生成分镜脚本');
  }
  const targetIdx = episode.shots.findIndex((s) => s.id === req.shotId);
  if (targetIdx === -1) {
    throw new Error('未找到对应的分镜条目');
  }

  const config = await getComfyConfig(ctx);
  const controller = new AbortController();
  ctx.activeJob.controller = controller;

  const baseShot = episode.shots[targetIdx];
  const nextSeed = req.newSeed
    ? Math.floor(Math.random() * 899_999_999) + 100_000
    : baseShot.seed;
  const workingShot: DramaShot = {
    ...baseShot,
    seed: nextSeed,
    status: 'rendering',
    errorMessage: undefined,
  };

  try {
    const rendered = await renderSingleShotInternal(ctx, {
      episode,
      shot: workingShot,
      engine: req.engine,
      config,
      signal: controller.signal,
      onStatus: (text) => {
        onProgress?.({
          episodeId: episode.id,
          stage: 'render',
          shotNo: workingShot.shotNo,
          totalShots: episode.shots.length,
          percent: 45,
          message: text,
        });
      },
    });

    const updatedShots = episode.shots.map((s, idx) => (idx === targetIdx ? rendered : s));
    const updatedEpisode: DramaEpisode = {
      ...episode,
      renderEngine: req.engine,
      shots: updatedShots,
      updatedAt: new Date().toISOString(),
    };
    await ctx.storage.upsertDramaEpisode(updatedEpisode);
    onProgress?.({
      episodeId: updatedEpisode.id,
      stage: 'done',
      shotNo: rendered.shotNo,
      totalShots: updatedEpisode.shots.length,
      percent: 100,
      message: `第 ${rendered.shotNo} 镜渲染完成`,
      episode: updatedEpisode,
    });
    return updatedEpisode;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '单镜渲染失败';
    const failedShot: DramaShot = {
      ...workingShot,
      status: 'error',
      errorMessage: msg,
    };
    const updatedEpisode: DramaEpisode = {
      ...episode,
      shots: episode.shots.map((s, idx) => (idx === targetIdx ? failedShot : s)),
      updatedAt: new Date().toISOString(),
    };
    await ctx.storage.upsertDramaEpisode(updatedEpisode);
    throw new Error(msg);
  } finally {
    if (ctx.activeJob.controller === controller) {
      ctx.activeJob.controller = null;
    }
  }
}
