import type { DramaShot } from '../../../shared/types';

export function buildZoompanFilter(
  motion: DramaShot['cameraMotion'],
  w: number,
  h: number,
  fps: number,
  durationSec: number,
): string {
  const totalFrames = Math.max(fps * 2, Math.round(durationSec * fps));
  let expr: string;
  switch (motion) {
    case 'zoom-in':
      expr = `z='min(1.16,1+0.16*on/${totalFrames})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
      break;
    case 'zoom-out':
      expr = `z='max(1.0,1.16-0.16*on/${totalFrames})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
      break;
    case 'pan-right':
      expr = `z='1.12':x='(iw-iw/zoom)*min(1,on/${totalFrames})':y='ih/2-(ih/zoom/2)'`;
      break;
    case 'pan-left':
      expr = `z='1.12':x='(iw-iw/zoom)*max(0,1-on/${totalFrames})':y='ih/2-(ih/zoom/2)'`;
      break;
    case 'static':
    default:
      expr = `z='1.03':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
      break;
  }
  return `scale=${w * 2}:${h * 2}:force_original_aspect_ratio=increase,crop=${w * 2}:${h * 2},zoompan=${expr}:d=${totalFrames}:s=${w}x${h}:fps=${fps},setsar=1`;
}
