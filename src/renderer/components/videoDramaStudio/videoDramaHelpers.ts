import type { DramaEpisode, DramaShot } from '@shared/types';
import { DRAMA_CAMERA_MOTION_META, DRAMA_VISUAL_STYLES } from '@shared/comfyuiPresets';
import { localMediaUrl } from '../../platform/tauri/media';

export function toMediaUrl(filePath?: string, cacheKey?: string): string | null {
  if (!filePath || !filePath.trim()) {
    return null;
  }
  const url = localMediaUrl(filePath);
  // 重新渲染后路径不变，靠查询串让页面重新取；asset 协议只认路径，不看查询串
  return url && cacheKey ? `${url}?v=${encodeURIComponent(cacheKey)}` : url;
}

export function buildSrtClientPreview(shots: readonly DramaShot[]): string {
  const fmt = (sec: number): string => {
    const safe = Math.max(0, sec);
    const h = String(Math.floor(safe / 3600)).padStart(2, '0');
    const m = String(Math.floor((safe % 3600) / 60)).padStart(2, '0');
    const s = String(Math.floor(safe % 60)).padStart(2, '0');
    const ms = String(Math.min(999, Math.round((safe - Math.floor(safe)) * 1000))).padStart(3, '0');
    return `${h}:${m}:${s},${ms}`;
  };
  let cursor = 0;
  return `${shots
    .map((shot, idx) => {
      const dur = Math.max(1, shot.durationSec || 4);
      const start = fmt(cursor);
      const end = fmt(cursor + dur);
      cursor += dur;
      const prefix = shot.speaker && shot.speaker !== '旁白' ? `【${shot.speaker}】` : '';
      return `${idx + 1}\n${start} --> ${end}\n${prefix}${shot.narration}`;
    })
    .join('\n\n')}\n`;
}

export function buildStoryboardMarkdownExport(ep: DramaEpisode): string {
  const chars = ep.characterBible
    .map((c) => `- **${c.name}**（${c.role}）：${c.appearanceZh}\n  - En: \`${c.appearanceEn}\``)
    .join('\n');
  const shots = ep.shots
    .map((s) =>
      [
        `### #${s.shotNo} ${s.title}（${s.durationSec}s · ${DRAMA_CAMERA_MOTION_META[s.cameraMotion]}）`,
        `- **场景**：${s.sceneLocation} ｜ **出场**：${s.characters.join('、')}`,
        `- **${s.speaker}**：${s.narration}`,
        `- **中文分镜**：${s.visualPromptZh}`,
        `- **ComfyUI Prompt**：\`${s.visualPromptEn}\``,
        `- **Seed**：\`${s.seed}\``,
      ].join('\n'),
    )
    .join('\n\n');
  return [
    `# ${ep.title} — AI 短剧导演分镜脚本`,
    '',
    `- **比例**：${ep.aspectRatio} ｜ **风格**：${DRAMA_VISUAL_STYLES[ep.visualStyle].label} ｜ **时长**：约 ${ep.totalDurationSec} 秒`,
    `- **前 3 秒钩子**：${ep.hookLine}`,
    '',
    '## 角色视觉一致性圣经',
    chars || '无',
    '',
    '## 分镜详情',
    shots,
    '',
  ].join('\n');
}
