// 纯文本 TXT/MD 分章与分卷提取纯函数（供拆书目录摘要与本地导入共用）。
import type { SourceChapterRef } from './schema/deconstruct';

export const MAX_SOURCE_CHAPTER_CATALOG = 2000;

const PLAIN_VOLUME_RE =
  /^\s*(?:第\s*[0-9一二三四五六七八九十百千万零两]+\s*[卷部季篇]|(?:Volume|Vol\.?)\s*\d+)[^\n]{0,40}$/i;
const PLAIN_CHAPTER_RE =
  /^\s*(?:#{1,3}\s*)?(?:第\s*[0-9一二三四五六七八九十百千万零两]+\s*[章回节话幕]|Chapter\s+\d+|CH\.?\s*\d+)(?:[\s:：·\-—、.]+[^\n]{0,60})?$/i;

/**
 * 从用户导入的整本小说 TXT/MD 文本中自动解析章节目录与分卷结构，
 * 以便导入自有整书后也能直接用于「整书全章参考」创作。
 */
export function extractChaptersFromPlainText(content: string): {
  readonly chapters: SourceChapterRef[];
  readonly volumes: string[];
} {
  const lines = content.split(/\r?\n/);
  const chapters: SourceChapterRef[] = [];
  const volumes: string[] = [];
  const seenVolumes = new Set<string>();
  let currentVolume = '第一卷';

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0 || trimmed.length > 72) {
      continue;
    }
    if (PLAIN_VOLUME_RE.test(trimmed) && !PLAIN_CHAPTER_RE.test(trimmed)) {
      currentVolume = trimmed.slice(0, 40);
      if (!seenVolumes.has(currentVolume)) {
        seenVolumes.add(currentVolume);
        volumes.push(currentVolume);
      }
      continue;
    }
    if (PLAIN_CHAPTER_RE.test(trimmed)) {
      const cleanedTitle = trimmed.replace(/^#{1,3}\s*/, '').trim().slice(0, 80);
      if (!seenVolumes.has(currentVolume)) {
        seenVolumes.add(currentVolume);
        volumes.push(currentVolume);
      }
      chapters.push({
        order: chapters.length + 1,
        title: cleanedTitle,
        volumeName: currentVolume,
      });
      if (chapters.length >= MAX_SOURCE_CHAPTER_CATALOG) {
        break;
      }
    }
  }

  return { chapters, volumes };
}
