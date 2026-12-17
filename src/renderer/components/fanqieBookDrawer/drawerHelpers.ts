import { isFullBookUnlocked } from '@shared/directoryDigest';
import type { FanqieBook, FanqieBookDirectoryResponse, FanqieChapterMeta, ReaderBounds } from '@shared/types';

export type ReaderTarget =
  | { readonly kind: 'chapter'; readonly chapter: FanqieChapterMeta }
  | { readonly kind: 'book-page'; readonly url: string; readonly title: string };

export const INITIAL_RENDER_COUNT = 400;
export const READER_NOTES_PREFIX = 'novelforge:reader-notes:';

export const QUICK_NOTE_CHIPS: ReadonlyArray<{ readonly label: string; readonly snippet: string }> = [
  { label: '金手指亮点', snippet: '- 【金手指机制】：' },
  { label: '爽点节奏', snippet: '- 【节奏与爽点】：' },
  { label: '反转钩子', snippet: '- 【反转/悬念钩子】：' },
  { label: '人设反差', snippet: '- 【主角/反派反差】：' },
];

export function loadSavedBookNotes(bookId: string): string {
  try {
    return window.localStorage.getItem(`${READER_NOTES_PREFIX}${bookId}`) ?? '';
  } catch {
    return '';
  }
}

export function persistBookNotes(bookId: string, text: string): void {
  try {
    if (text.trim().length === 0) {
      window.localStorage.removeItem(`${READER_NOTES_PREFIX}${bookId}`);
    } else {
      window.localStorage.setItem(`${READER_NOTES_PREFIX}${bookId}`, text);
    }
  } catch {
    // Ignore storage quota / private mode error
  }
}

export function formatShortDate(iso?: string): string {
  if (!iso) {
    return '';
  }
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) {
    return '';
  }
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function estimateUpdateCadence(chapters: readonly FanqieChapterMeta[]): string | null {
  const dated = chapters
    .map((ch) => (ch.publishedAt ? new Date(ch.publishedAt).getTime() : Number.NaN))
    .filter((ts) => Number.isFinite(ts));
  if (dated.length < 4) {
    return null;
  }
  const recent = dated.slice(-12);
  const spanDays = (recent[recent.length - 1] - recent[0]) / (1000 * 60 * 60 * 24);
  if (spanDays <= 0.25) {
    return null;
  }
  const perDay = (recent.length - 1) / spanDays;
  if (perDay >= 1) {
    return `日均约 ${perDay.toFixed(1)} 章`;
  }
  const daysPerChapter = 1 / perDay;
  return `约 ${daysPerChapter.toFixed(1)} 天/章`;
}

export function buildDirectoryExportMarkdown(
  book: FanqieBook,
  dir: FanqieBookDirectoryResponse,
): string {
  const fullUnlocked = isFullBookUnlocked(dir);
  const lines = dir.chapters.map((ch) => {
    const dateStr = ch.publishedAt ? `（${formatShortDate(ch.publishedAt)}）` : '';
    const statusStr = ch.isFreeWebPreview
      ? fullUnlocked
        ? '【已解锁】'
        : '【可免费读】'
      : '【需App/VIP】';
    return `- ${ch.order}. ${ch.title} ${statusStr}${dateStr}`;
  });
  return [
    `# ${book.title} — 公开章节目录`,
    '',
    `- **作者**：${book.author}`,
    `- **分类**：${book.category} ｜ **评分**：${book.score.toFixed(1)} ｜ **热度**：${book.readCountText}`,
    `- **状态**：${book.status} ｜ **总章节数**：${dir.totalChapters} 章（已解锁 ${dir.freePreviewCount} 章）`,
    '',
    '## 作品简介',
    book.abstract,
    '',
    `## 章节目录（共 ${dir.chapters.length} 章）`,
    ...lines,
    '',
  ].join('\n');
}

export function measureSlotBounds(el: HTMLDivElement | null): ReaderBounds | null {
  if (!el) {
    return null;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width < 120 || rect.height < 120) {
    return null;
  }
  return {
    x: Math.round(rect.left),
    y: Math.round(rect.top),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  };
}
