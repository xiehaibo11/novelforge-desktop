import type {
  FanqieBook,
  FanqieBookDirectoryResponse,
  FanqieChapterMeta,
  SourceChapterRef,
} from './types';

const OPENING_CHAPTER_LIMIT = 20;
const MID_ARC_SAMPLE_LIMIT = 35;
const LATEST_CHAPTER_LIMIT = 5;
const MAX_USER_NOTES_CHARS = 1800;
const MAX_TOTAL_DIGEST_CHARS = 4800;
export const MAX_SOURCE_CHAPTER_CATALOG = 2000;
/** 内置离线快照目录的伪造卷名，真实番茄目录不会出现此卷名。 */
export const OFFLINE_SAMPLE_VOLUME_NAME = '第一卷：离线示例试读卷';

/** 只有番茄实时或缓存目录才是真实目录；离线快照目录是内置示例章纲，不得写入拆书资产。 */
export function isRealDirectorySource(source: string | undefined): boolean {
  return source === 'live-api' || source === 'cached';
}

/** 判断章节列表是否来自离线伪目录（含历史上被污染写入的记录）。 */
export function isOfflineSampleCatalog(
  chapters: readonly { readonly volumeName?: string }[] | undefined,
): boolean {
  return (chapters ?? []).some((ch) => ch.volumeName === OFFLINE_SAMPLE_VOLUME_NAME);
}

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

/**
 * 判断全书目录中的所有章节是否已全部解锁（例如已登录 VIP 全本畅读或全本免费书）。
 */
export function isFullBookUnlocked(directory: FanqieBookDirectoryResponse | null): boolean {
  if (!directory || directory.totalChapters <= 0) {
    return false;
  }
  return directory.freePreviewCount >= directory.totalChapters;
}

interface VolumeRange {
  readonly name: string;
  readonly startOrder: number;
  readonly endOrder: number;
  readonly count: number;
}

function summarizeVolumeRanges(chapters: readonly FanqieChapterMeta[]): VolumeRange[] {
  const ranges: VolumeRange[] = [];
  for (const ch of chapters) {
    const volName = ch.volumeName.trim() || '默认卷';
    const last = ranges[ranges.length - 1];
    if (last && last.name === volName) {
      ranges[ranges.length - 1] = {
        ...last,
        endOrder: ch.order,
        count: last.count + 1,
      };
    } else {
      ranges.push({
        name: volName,
        startOrder: ch.order,
        endOrder: ch.order,
        count: 1,
      });
    }
  }
  return ranges;
}

function sampleEvenly<T>(items: readonly T[], maxCount: number): T[] {
  if (items.length <= maxCount || maxCount <= 0) {
    return [...items];
  }
  const picked: T[] = [];
  const step = (items.length - 1) / Math.max(1, maxCount - 1);
  const used = new Set<number>();
  for (let i = 0; i < maxCount; i += 1) {
    const idx = Math.min(items.length - 1, Math.round(i * step));
    if (!used.has(idx)) {
      used.add(idx);
      picked.push(items[idx]);
    }
  }
  return picked;
}

function formatChapterEntry(ch: FanqieChapterMeta): string {
  return `${ch.order}. ${ch.title.trim()}`;
}

export interface FullBookDigestInput {
  readonly book: Pick<FanqieBook, 'title' | 'sampleText'>;
  readonly directory: FanqieBookDirectoryResponse | null;
  readonly userNotes?: string;
  readonly updateCadence?: string | null;
}

/**
 * 基于全书所有章节的公开目录元数据 + 用户个人「边读边拆」笔记，构建全书结构化拆书摘要。
 * 彻底移除旧版“仅前 10 章”截断限制，完整覆盖全书卷宗划分、开篇 20 章、中后期均匀抽样大剧情节点与最新收尾格局。
 */
export function buildFullBookDirectoryDigest({
  book,
  directory,
  userNotes,
  updateCadence,
}: FullBookDigestInput): string {
  const sections: string[] = [];

  const trimmedBaseSample = book.sampleText?.trim() ?? '';
  if (trimmedBaseSample.length > 0) {
    sections.push(trimmedBaseSample.slice(0, 600));
  }

  const trimmedNotes = userNotes?.trim() ?? '';

  if (directory && directory.chapters.length > 0) {
    const chapters = directory.chapters;
    const total = chapters.length;
    const unlockedLabel = isFullBookUnlocked(directory)
      ? `全本已解锁 ${directory.freePreviewCount}/${total} 章`
      : `当前解锁 ${directory.freePreviewCount}/${total} 章`;

    const volumeRanges = summarizeVolumeRanges(chapters);
    const volumeSummary =
      volumeRanges.length > 1
        ? volumeRanges
            .slice(0, 12)
            .map((v) => `${v.name}（第${v.startOrder}-${v.endOrder}章，共${v.count}章）`)
            .join(' ｜ ')
        : `${volumeRanges[0]?.name ?? '单卷连载'}（共 ${total} 章）`;

    const headerParts = [
      `共 ${total} 章`,
      unlockedLabel,
      updateCadence ? `更新节奏：${updateCadence}` : '',
      `分卷结构：${volumeSummary}`,
    ].filter((part) => part.length > 0);
    sections.push(`【全书目录架构总览】${headerParts.join('；')}`);

    const opening = chapters.slice(0, OPENING_CHAPTER_LIMIT);
    sections.push(
      `【开篇前 ${opening.length} 章节奏脉络】${opening.map(formatChapterEntry).join('；')}`,
    );

    if (total > OPENING_CHAPTER_LIMIT) {
      const latestStart = Math.max(OPENING_CHAPTER_LIMIT, total - LATEST_CHAPTER_LIMIT);
      const midPool = chapters.slice(OPENING_CHAPTER_LIMIT, latestStart);
      if (midPool.length > 0) {
        const sampledMid = sampleEvenly(midPool, MID_ARC_SAMPLE_LIMIT);
        const midHeader =
          midPool.length <= MID_ARC_SAMPLE_LIMIT
            ? `【中后期第 ${opening.length + 1}–${latestStart} 章全量脉络】`
            : `【中后期全书脉络均匀抽样（覆盖第 ${opening.length + 1}–${latestStart} 章，精选 ${sampledMid.length}/${midPool.length} 个剧情节点）】`;
        sections.push(`${midHeader}${sampledMid.map(formatChapterEntry).join('；')}`);
      }

      const latest = chapters.slice(latestStart);
      if (latest.length > 0) {
        sections.push(
          `【最新/收尾 ${latest.length} 章格局】${latest.map(formatChapterEntry).join('；')}`,
        );
      }
    }
  }

  // 优先完整保留用户个人手写拆书笔记
  const notesSection =
    trimmedNotes.length > 0
      ? `【作者个人边读边拆笔记】\n${trimmedNotes.slice(0, MAX_USER_NOTES_CHARS)}`
      : '';

  if (sections.length === 0 && !notesSection) {
    return '';
  }

  const directoryBlock = sections.join('\n\n');
  if (!notesSection) {
    return directoryBlock.slice(0, MAX_TOTAL_DIGEST_CHARS);
  }

  const budgetForDirectory = Math.max(
    600,
    MAX_TOTAL_DIGEST_CHARS - notesSection.length - 2,
  );
  const clippedDirectory =
    directoryBlock.length > budgetForDirectory
      ? `${directoryBlock.slice(0, budgetForDirectory - 1)}…`
      : directoryBlock;

  return [clippedDirectory, notesSection].filter((s) => s.length > 0).join('\n\n');
}
