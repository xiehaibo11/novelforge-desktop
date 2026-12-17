import type { DramaEpisode, DramaShot } from '../../../shared/types';
import { DRAMA_VISUAL_STYLES } from '../../../shared/comfyuiPresets';

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildStoryboardCardHtml(
  episode: DramaEpisode,
  shot: DramaShot,
  width: number,
  height: number,
): string {
  const styleMeta = DRAMA_VISUAL_STYLES[episode.visualStyle];
  const [bg1, bg2] = styleMeta.paletteBg;
  const accent = styleMeta.accentHex;
  const isVertical = height >= width;
  const charPills = shot.characters
    .slice(0, 4)
    .map(
      (c) =>
        `<span style="display:inline-block;padding:6px 14px;border-radius:999px;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.22);font-size:${isVertical ? 18 : 16}px;color:#f8fafc;margin-right:8px;">${escapeHtml(c)}</span>`,
    )
    .join('');

  return `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;width:${width}px;height:${height}px;overflow:hidden;font-family:'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif;background:radial-gradient(circle at 25% 20%, ${accent}33 0%, transparent 45%), linear-gradient(155deg, ${bg1} 0%, ${bg2} 62%, #05070d 100%);color:#f8fafc;position:relative;box-sizing:border-box;">
  <div style="position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.03) 1px,transparent 1px);background-size:48px 48px;"></div>
  <div style="position:absolute;top:${isVertical ? 56 : 36}px;left:${isVertical ? 42 : 48}px;right:${isVertical ? 42 : 48}px;display:flex;justify-content:space-between;align-items:center;">
    <div style="padding:8px 18px;border-radius:999px;background:rgba(0,0,0,0.45);border:1px solid ${accent}88;font-size:${isVertical ? 20 : 18}px;font-weight:700;color:${accent};letter-spacing:1px;">
      SHOT ${String(shot.shotNo).padStart(2, '0')} / ${String(episode.shots.length).padStart(2, '0')}
    </div>
    <div style="padding:8px 16px;border-radius:999px;background:rgba(0,0,0,0.42);border:1px solid rgba(255,255,255,0.2);font-size:${isVertical ? 18 : 16}px;color:#cbd5e1;">
      ${escapeHtml(styleMeta.label)} · ${escapeHtml(shot.sceneLocation)}
    </div>
  </div>

  <div style="position:absolute;top:${isVertical ? 230 : 120}px;left:${isVertical ? 44 : 64}px;right:${isVertical ? 44 : 64}px;padding:${isVertical ? 36 : 28}px;border-radius:28px;background:rgba(15,23,42,0.58);border:1px solid rgba(255,255,255,0.16);box-shadow:0 24px 60px rgba(0,0,0,0.45);">
    <div style="font-size:${isVertical ? 22 : 18}px;color:${accent};font-weight:700;margin-bottom:14px;letter-spacing:0.5px;">
      ${escapeHtml(episode.title.slice(0, 28))}
    </div>
    <div style="font-size:${isVertical ? 40 : 34}px;font-weight:800;line-height:1.3;color:#ffffff;margin-bottom:20px;">
      ${escapeHtml(shot.title)}
    </div>
    <div style="font-size:${isVertical ? 24 : 21}px;line-height:1.6;color:#e2e8f0;margin-bottom:24px;">
      ${escapeHtml(shot.visualPromptZh.slice(0, 120))}
    </div>
    <div style="margin-bottom:14px;">${charPills}</div>
    <div style="font-size:15px;color:#94a3b8;line-height:1.5;font-family:monospace;opacity:0.85;">
      ComfyUI Prompt: ${escapeHtml(shot.visualPromptEn.slice(0, 150))}
    </div>
  </div>

  <div style="position:absolute;bottom:0;left:0;right:0;height:${isVertical ? 320 : 190}px;background:linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.35) 60%, transparent 100%);"></div>
</body>
</html>`;
}

export function buildSubtitleOverlayHtml(
  shot: DramaShot,
  width: number,
  height: number,
): string {
  const isVertical = height >= width;
  const speakerBadge =
    shot.speaker && shot.speaker !== '旁白'
      ? `<div style="display:inline-block;padding:4px 16px;margin-bottom:10px;border-radius:999px;background:rgba(245,158,11,0.92);color:#111827;font-size:${isVertical ? 22 : 20}px;font-weight:800;letter-spacing:1px;box-shadow:0 4px 12px rgba(0,0,0,0.45);">${escapeHtml(shot.speaker)}</div>`
      : '';

  return `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;width:${width}px;height:${height}px;overflow:hidden;background:transparent;font-family:'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif;position:relative;">
  <div style="position:absolute;left:${isVertical ? 36 : 72}px;right:${isVertical ? 36 : 72}px;bottom:${isVertical ? 140 : 54}px;text-align:center;">
    ${speakerBadge}
    <div style="display:inline-block;max-width:100%;padding:12px 22px;border-radius:16px;background:rgba(0,0,0,0.58);color:#ffffff;font-size:${isVertical ? 32 : 30}px;font-weight:800;line-height:1.42;letter-spacing:0.6px;text-shadow:-2px -2px 0 #000,2px -2px 0 #000,-2px 2px 0 #000,2px 2px 0 #000,0 4px 14px rgba(0,0,0,0.85);">
      ${escapeHtml(shot.narration.trim())}
    </div>
  </div>
</body>
</html>`;
}
