import { getPlatform } from '../../platform';
import * as path from '../../platform/path';
import { DRAMA_ASPECT_DIMENSIONS, DRAMA_VISUAL_STYLES } from '../../../shared/comfyuiPresets';
import type { DramaEpisode, DramaShot } from '../../../shared/types';
import type { VideoDramaContext } from './context';
import { execFileAsync } from './ffmpegTools';
import { buildStoryboardCardHtml } from './htmlCards';

export async function renderLocalStoryboardImage(
  ctx: VideoDramaContext,
  episode: DramaEpisode,
  shot: DramaShot,
  outputPath: string,
  ffmpegBin: string | null,
): Promise<void> {
  const dims = DRAMA_ASPECT_DIMENSIONS[episode.aspectRatio];
  await getPlatform().fs.mkdir(path.dirname(outputPath));

  if (ctx.htmlToPng) {
    const html = buildStoryboardCardHtml(episode, shot, dims.videoWidth, dims.videoHeight);
    const pngBuffer = await ctx.htmlToPng({
      html,
      width: dims.videoWidth,
      height: dims.videoHeight,
      transparent: false,
    });
    await getPlatform().fs.write(outputPath, pngBuffer);
    return;
  }

  if (ffmpegBin) {
    const styleMeta = DRAMA_VISUAL_STYLES[episode.visualStyle];
    const hexColor = styleMeta.paletteBg[0].replace('#', '0x');
    await execFileAsync(
      ffmpegBin,
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        `color=c=${hexColor}:s=${dims.videoWidth}x${dims.videoHeight}:d=1`,
        '-frames:v',
        '1',
        outputPath,
      ],
      { timeout: 15000 },
    );
    return;
  }

  throw new Error('缺少画面渲染器（请启动 ComfyUI 或确认已安装 FFmpeg）');
}
