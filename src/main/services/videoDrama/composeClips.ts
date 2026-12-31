import { getPlatform } from '../../platform';
import * as path from '../../platform/path';
import type { AspectDimensions } from '../../../shared/comfyuiPresets';
import type {
  ComfyUiConfig,
  DramaComposeRequest,
  DramaEpisode,
  DramaShot,
  VideoPipelineProgressEvent,
} from '../../../shared/types';
import type { VideoDramaContext } from './context';
import { execFileAsync } from './ffmpegTools';
import { renderLocalStoryboardImage } from './localRender';
import { buildSubtitleOverlayHtml } from './htmlCards';
import { buildZoompanFilter } from './composeFilters';
import { synthesizeShotAudio } from './shotAudio';

export async function renderEpisodeClips(opts: {
  readonly ctx: VideoDramaContext;
  readonly req: DramaComposeRequest;
  readonly episode: DramaEpisode;
  readonly config: ComfyUiConfig;
  readonly dims: AspectDimensions;
  readonly fps: number;
  readonly episodeDir: string;
  readonly clipsDir: string;
  readonly subsDir: string;
  readonly ffmpegBin: string;
  readonly ffprobeBin: string | null;
  readonly onProgress?: (event: VideoPipelineProgressEvent) => void;
  readonly externalSignal?: AbortSignal;
}): Promise<{ readonly updatedShots: DramaShot[]; readonly clipPaths: string[] }> {
  const {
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
    externalSignal,
  } = opts;
  const updatedShots: DramaShot[] = [];
  const clipPaths: string[] = [];

  for (let i = 0; i < episode.shots.length; i += 1) {
    if (externalSignal?.aborted) {
      throw new Error('任务已取消');
    }
    let shot = episode.shots[i];
    const pctBase = Math.round((i / episode.shots.length) * 75);

    // Ensure every shot has a valid visual media file
    let mediaPath = shot.mediaPath;
    if (!mediaPath) {
      const fallbackImg = path.join(
        episodeDir,
        'shots',
        `shot_${String(shot.shotNo).padStart(2, '0')}_fallback.png`,
      );
      await renderLocalStoryboardImage(ctx, episode, shot, fallbackImg, ffmpegBin);
      mediaPath = fallbackImg;
      shot = { ...shot, mediaKind: 'image', mediaPath: fallbackImg, status: 'done' };
    }

    onProgress?.({
      episodeId: episode.id,
      stage: 'tts',
      shotNo: shot.shotNo,
      totalShots: episode.shots.length,
      percent: Math.min(82, 10 + pctBase),
      message: `正在生成第 ${shot.shotNo}/${episode.shots.length} 镜配音与镜头运镜片段…`,
    });

    const { audioPath, actualDurationSec } = await synthesizeShotAudio(
      shot,
      config,
      episodeDir,
      ffmpegBin,
      ffprobeBin,
      req.enableTts,
      (message) =>
        onProgress?.({
          episodeId: episode.id,
          stage: 'tts',
          shotNo: shot.shotNo,
          totalShots: episode.shots.length,
          percent: Math.min(82, 10 + pctBase),
          message,
        }),
    );

    let subtitlePngPath: string | null = null;
    if (req.enableSubtitleBurn && ctx.htmlToPng && shot.narration.trim().length > 0) {
      subtitlePngPath = path.join(subsDir, `sub_${String(shot.shotNo).padStart(2, '0')}.png`);
      const subHtml = buildSubtitleOverlayHtml(shot, dims.videoWidth, dims.videoHeight);
      const subBuf = await ctx.htmlToPng({
        html: subHtml,
        width: dims.videoWidth,
        height: dims.videoHeight,
        transparent: true,
      });
      await getPlatform().fs.write(subtitlePngPath, subBuf);
    }

    const clipPath = path.join(clipsDir, `clip_${String(shot.shotNo).padStart(2, '0')}.mp4`);
    const args: string[] = ['-y'];

    if (shot.mediaKind === 'video') {
      args.push('-stream_loop', '-1', '-i', mediaPath);
      if (subtitlePngPath) {
        args.push('-i', subtitlePngPath);
      }
      args.push('-i', audioPath);

      const baseVideoFilter = `scale=${dims.videoWidth}:${dims.videoHeight}:force_original_aspect_ratio=increase,crop=${dims.videoWidth}:${dims.videoHeight},fps=${fps},setsar=1`;
      if (subtitlePngPath) {
        args.push(
          '-filter_complex',
          `[0:v]${baseVideoFilter}[v0];[v0][1:v]overlay=0:0:shortest=0[vout]`,
          '-map',
          '[vout]',
          '-map',
          '2:a:0',
        );
      } else {
        args.push('-vf', baseVideoFilter, '-map', '0:v:0', '-map', '1:a:0');
      }
    } else {
      // Still image -> cinematic Ken Burns zoom/pan motion
      args.push('-loop', '1', '-i', mediaPath);
      if (subtitlePngPath) {
        args.push('-i', subtitlePngPath);
      }
      args.push('-i', audioPath);

      const zpFilter = buildZoompanFilter(
        shot.cameraMotion,
        dims.videoWidth,
        dims.videoHeight,
        fps,
        actualDurationSec,
      );
      if (subtitlePngPath) {
        args.push(
          '-filter_complex',
          `[0:v]${zpFilter}[v0];[v0][1:v]overlay=0:0:shortest=0[vout]`,
          '-map',
          '[vout]',
          '-map',
          '2:a:0',
        );
      } else {
        args.push('-vf', zpFilter, '-map', '0:v:0', '-map', '1:a:0');
      }
    }

    args.push(
      '-t',
      String(actualDurationSec),
      '-af',
      'apad',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '21',
      '-pix_fmt',
      'yuv420p',
      '-r',
      String(fps),
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-ar',
      '44100',
      '-ac',
      '2',
      clipPath,
    );

    await execFileAsync(ffmpegBin, args, { timeout: 120000, signal: externalSignal });
    clipPaths.push(clipPath);
    updatedShots.push({
      ...shot,
      durationSec: actualDurationSec,
      audioPath,
      status: 'done',
    });
  }
  return { updatedShots, clipPaths };
}
