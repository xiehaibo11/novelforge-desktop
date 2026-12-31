import { getPlatform } from '../../platform';
import * as path from '../../platform/path';
import type { ComfyUiConfig, DramaShot } from '../../../shared/types';
import { execFileAsync, findExecutable } from './ffmpegTools';

export async function synthesizeShotAudio(
  shot: DramaShot,
  config: ComfyUiConfig,
  episodeDir: string,
  ffmpegBin: string,
  ffprobeBin: string | null,
  enableTts: boolean,
  onNotice?: (message: string) => void,
): Promise<{ audioPath: string; actualDurationSec: number }> {
  const audioDir = path.join(episodeDir, 'audio');
  await getPlatform().fs.mkdir(audioDir);
  const outM4a = path.join(audioDir, `shot_${String(shot.shotNo).padStart(2, '0')}.m4a`);

  const sayBin =
    enableTts && config.ttsVoice !== 'none' && getPlatform().env.platform === 'darwin'
      ? await findExecutable('say')
      : null;

  const cleanSpeech = shot.narration
    .replace(/[【】\[\]（）()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const shotLabel = `第 ${shot.shotNo} 镜`;
  if (enableTts && config.ttsVoice !== 'none' && cleanSpeech.length > 0 && !sayBin) {
    onNotice?.(`${shotLabel}未找到系统语音合成（say），已降级为无配音片段`);
  }
  if (sayBin && cleanSpeech.length > 0) {
    const tmpAiff = path.join(audioDir, `shot_${String(shot.shotNo).padStart(2, '0')}.aiff`);
    try {
      await execFileAsync(
        sayBin,
        [
          '-v',
          config.ttsVoice || 'Tingting',
          '-r',
          String(Math.max(120, Math.min(280, Math.round(config.ttsRate || 195)))),
          '-o',
          tmpAiff,
          cleanSpeech,
        ],
        { timeout: 30000 },
      );
      await execFileAsync(
        ffmpegBin,
        ['-y', '-i', tmpAiff, '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', outM4a],
        { timeout: 20000 },
      );
      await getPlatform().fs.remove(tmpAiff).catch(() => undefined);

      let probedSec = shot.durationSec;
      if (ffprobeBin) {
        try {
          const { stdout } = await execFileAsync(
            ffprobeBin,
            [
              '-v',
              'error',
              '-show_entries',
              'format=duration',
              '-of',
              'default=noprint_wrappers=1:nokey=1',
              outM4a,
            ],
            { timeout: 10000 },
          );
          const parsedDur = Number.parseFloat(stdout.trim());
          if (Number.isFinite(parsedDur) && parsedDur > 0.4) {
            probedSec = Number(Math.max(2.5, parsedDur + 0.35).toFixed(2));
          }
        } catch {
          // keep estimated duration
        }
      }
      return { audioPath: outM4a, actualDurationSec: probedSec };
    } catch (err: unknown) {
      await getPlatform().fs.remove(tmpAiff).catch(() => undefined);
      const reason = err instanceof Error ? err.message : '未知错误';
      onNotice?.(`${shotLabel}配音合成失败（${reason.slice(0, 120)}），已降级为无配音片段`);
    }
  }

  // Fallback: generate clean silent audio matching shot.durationSec
  const safeDur = Math.max(2.5, shot.durationSec || 4.0);
  await execFileAsync(
    ffmpegBin,
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'anullsrc=channel_layout=stereo:sample_rate=44100',
      '-t',
      String(safeDur),
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      outM4a,
    ],
    { timeout: 15000 },
  );
  return { audioPath: outM4a, actualDurationSec: safeDur };
}
