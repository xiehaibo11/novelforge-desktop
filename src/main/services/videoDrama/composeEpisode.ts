import { getPlatform } from '../../platform';
import * as path from '../../platform/path';
import { DRAMA_ASPECT_DIMENSIONS } from '../../../shared/comfyuiPresets';
import type {
  DramaComposeRequest,
  DramaEpisode,
  VideoPipelineProgressEvent,
} from '../../../shared/types';
import type { VideoDramaContext } from './context';
import { execFileAsync, findExecutable } from './ffmpegTools';
import { renderEpisodeClips } from './composeClips';
import { buildEpisodeSrt, buildEpisodeStoryboardMarkdown } from './storyboardExport';
import { getComfyConfig, getEpisodeDir } from './studioOps';

export async function composeEpisode(
  ctx: VideoDramaContext,
  req: DramaComposeRequest,
  onProgress?: (event: VideoPipelineProgressEvent) => void,
  externalSignal?: AbortSignal,
  projectId?: string,
): Promise<DramaEpisode> {
  // 独立合成（IPC）时自行登记为可取消任务；一键流程已由外层登记，不覆盖
  let ownJob: AbortController | null = null;
  let signal: AbortSignal;
  if (externalSignal) {
    signal = externalSignal;
  } else {
    ownJob = new AbortController();
    ctx.activeJob.controller = ownJob;
    signal = ownJob.signal;
  }
  try {
    return await composeEpisodeInner(ctx, req, onProgress, signal, projectId);
  } catch (err: unknown) {
    if (signal.aborted) {
      throw new Error('任务已取消');
    }
    throw err;
  } finally {
    if (ownJob && ctx.activeJob.controller === ownJob) {
      ctx.activeJob.controller = null;
    }
  }
}

async function composeEpisodeInner(
  ctx: VideoDramaContext,
  req: DramaComposeRequest,
  onProgress: ((event: VideoPipelineProgressEvent) => void) | undefined,
  signal: AbortSignal,
  projectId: string | undefined,
): Promise<DramaEpisode> {
  const ffmpegBin = await findExecutable('ffmpeg');
  if (!ffmpegBin) {
    throw new Error('未检测到本地 FFmpeg（请运行 brew install ffmpeg 后重试合成成片）');
  }
  const ffprobeBin = await findExecutable('ffprobe');

  const episodes = await ctx.storage.getDramaEpisodes(projectId);
  const episode = episodes.find((ep) => ep.id === req.episodeId);
  if (!episode || episode.shots.length === 0) {
    throw new Error('当前短剧分集没有可合成的分镜');
  }

  const config = await getComfyConfig(ctx);
  const dims = DRAMA_ASPECT_DIMENSIONS[episode.aspectRatio];
  const fps = Math.max(16, Math.min(30, Math.round(config.fps || 24)));
  const episodeDir = getEpisodeDir(ctx, episode.id);
  const clipsDir = path.join(episodeDir, 'clips');
  const subsDir = path.join(episodeDir, 'subs');
  await Promise.all([
    getPlatform().fs.mkdir(clipsDir),
    getPlatform().fs.mkdir(subsDir),
  ]);

  const { updatedShots, clipPaths } = await renderEpisodeClips({
    ctx,
    req,
    episode,
    config,
    dims,
    fps,
    episodeDir,
    clipsDir,
    subsDir,
    ffmpegBin,
    ffprobeBin,
    onProgress,
    externalSignal: signal,
  });

  onProgress?.({
    episodeId: episode.id,
    stage: 'compose',
    totalShots: updatedShots.length,
    percent: 90,
    message: '正在拼接所有分镜、封装高清 H.264 短剧成片与 SRT 字幕…',
  });

  const concatListPath = path.join(episodeDir, 'concat.txt');
  const concatText = clipPaths
    .map((p) => `file '${p.replace(/'/g, "'\\''")}'`)
    .join('\n');
  await getPlatform().fs.write(concatListPath, `${concatText}\n`);

  const finalVideoPath = path.join(episodeDir, `drama_final_${Date.now()}.mp4`);
  await execFileAsync(
    ffmpegBin,
    [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatListPath,
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-ar',
      '44100',
      '-ac',
      '2',
      finalVideoPath,
    ],
    { timeout: 180000, signal },
  );

  const srtPath = path.join(episodeDir, 'episode.srt');
  await getPlatform().fs.write(srtPath, buildEpisodeSrt(updatedShots));

  const totalDurationSec = Number(
    updatedShots.reduce((sum, s) => sum + s.durationSec, 0).toFixed(1),
  );

  const finalEpisode: DramaEpisode = {
    ...episode,
    shots: updatedShots,
    finalVideoPath,
    srtPath,
    bundleDir: episodeDir,
    totalDurationSec,
    updatedAt: new Date().toISOString(),
  };

  const scriptMdPath = path.join(episodeDir, '导演分镜脚本与ComfyUI提示词.md');
  await getPlatform().fs.write(scriptMdPath, buildEpisodeStoryboardMarkdown(finalEpisode));

  const manifestPath = path.join(episodeDir, 'jianying-pack.json');
  await getPlatform().fs.write(
    manifestPath,
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        episodeTitle: finalEpisode.title,
        aspectRatio: finalEpisode.aspectRatio,
        totalDurationSec,
        finalVideoPath,
        srtPath,
        shots: updatedShots.map((s) => ({
          shotNo: s.shotNo,
          title: s.title,
          durationSec: s.durationSec,
          cameraMotion: s.cameraMotion,
          speaker: s.speaker,
          narration: s.narration,
          mediaPath: s.mediaPath,
          audioPath: s.audioPath,
          visualPromptEn: s.visualPromptEn,
        })),
      },
      null,
      2,
    ),
  );

  await ctx.storage.upsertDramaEpisode(finalEpisode);

  onProgress?.({
    episodeId: finalEpisode.id,
    stage: 'done',
    totalShots: updatedShots.length,
    percent: 100,
    message: `短剧成片合成完成！共 ${updatedShots.length} 镜 · ${totalDurationSec} 秒`,
    episode: finalEpisode,
  });

  return finalEpisode;
}
