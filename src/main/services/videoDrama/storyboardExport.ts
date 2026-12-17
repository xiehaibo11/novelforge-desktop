import type { DramaEpisode, DramaShot } from '../../../shared/types';

export function formatSrtTimestamp(totalSeconds: number): string {
  const safeSec = Math.max(0, totalSeconds);
  const hours = Math.floor(safeSec / 3600);
  const minutes = Math.floor((safeSec % 3600) / 60);
  const seconds = Math.floor(safeSec % 60);
  const millis = Math.round((safeSec - Math.floor(safeSec)) * 1000);
  const pad2 = (v: number): string => String(v).padStart(2, '0');
  const pad3 = (v: number): string => String(Math.min(999, v)).padStart(3, '0');
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)},${pad3(millis)}`;
}

/**
 * 为短剧所有分镜生成标准 UTF-8 SRT 字幕文件（剪映 / CapCut / Premiere / 抖音直接导入）。
 */
export function buildEpisodeSrt(shots: readonly DramaShot[]): string {
  let cursor = 0;
  const blocks: string[] = [];

  shots.forEach((shot, idx) => {
    const duration = Math.max(1.0, shot.durationSec || 4.0);
    const start = formatSrtTimestamp(cursor);
    const end = formatSrtTimestamp(cursor + duration);
    const prefix = shot.speaker && shot.speaker !== '旁白' ? `【${shot.speaker}】` : '';
    blocks.push(`${idx + 1}\n${start} --> ${end}\n${prefix}${shot.narration.trim()}`);
    cursor += duration;
  });

  return `${blocks.join('\n\n')}\n`;
}

export function buildEpisodeStoryboardMarkdown(episode: DramaEpisode): string {
  const bibleLines = episode.characterBible
    .map(
      (c) =>
        `- **${c.name}**（${c.role}）：${c.appearanceZh}\n  - En Prompt: \`${c.appearanceEn}\``,
    )
    .join('\n');

  const shotLines = episode.shots
    .map((shot) =>
      [
        `### #${shot.shotNo} ${shot.title}（${shot.durationSec}s · ${shot.cameraMotion}）`,
        `- **场景**：${shot.sceneLocation} ｜ **人物**：${shot.characters.join('、')}`,
        `- **${shot.speaker}字幕/配音**：${shot.narration}`,
        `- **中文分镜描述**：${shot.visualPromptZh}`,
        `- **ComfyUI 正向提示词**：\`${shot.visualPromptEn}\``,
        `- **Seed**：\`${shot.seed}\``,
      ].join('\n'),
    )
    .join('\n\n');

  return [
    `# ${episode.title} — AI 短剧导演分镜脚本`,
    '',
    `- **画面比例**：${episode.aspectRatio} ｜ **总时长**：约 ${episode.totalDurationSec} 秒 ｜ **镜头数**：${episode.shots.length} 镜`,
    `- **黄金 3 秒钩子**：${episode.hookLine}`,
    '',
    '## 角色视觉一致性圣经（Character Prompt Bible）',
    bibleLines || '无',
    '',
    '## 分镜详情与 ComfyUI 提示词',
    shotLines,
    '',
  ].join('\n');
}
