import type { ChapterItem } from '@shared/types';

// 工作区每次保存都用新数组。多个常驻页共享同一份统计，切书后原数组可被回收。
interface ChapterMetrics {
  readonly total: number;
  readonly written: number;
  readonly published: number;
  readonly scheduled: number;
  readonly words: ReadonlyMap<string, number>;
}

const books = new WeakMap<readonly ChapterItem[], ChapterMetrics>();
const chapters = new WeakMap<ChapterItem, { text: string; words: number }>();

export function countWords(text: string): number {
  return text.replace(/\s+/g, '').length;
}

export function savedWordCount(chapter: ChapterItem): number {
  const cached = chapters.get(chapter);
  if (cached?.text === chapter.content) return cached.words;
  const words = countWords(chapter.content);
  chapters.set(chapter, { text: chapter.content, words });
  return words;
}

export function chapterMetrics(items: readonly ChapterItem[]): ChapterMetrics {
  const existing = books.get(items);
  if (existing) return existing;
  let total = 0, written = 0, published = 0, scheduled = 0;
  const words = new Map<string, number>();
  for (const chapter of items) {
    const count = savedWordCount(chapter);
    words.set(chapter.id, count);
    total += count;
    if (count) written++;
    if (chapter.publishStatus === 'published') published++;
    if (chapter.publishStatus === 'scheduled') scheduled++;
  }
  const metrics = { total, written, published, scheduled, words };
  books.set(items, metrics);
  return metrics;
}
