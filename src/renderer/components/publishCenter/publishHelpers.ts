import { cleanChapterForPublish } from '@shared/textFormat';
import type { ChapterItem } from '@shared/types';

export function countWords(text: string): number {
  return text.replace(/\s+/g, '').length;
}

/** 待发的章：写了正文、还没发布。默认勾选和「全选」都只选这些 */
export function pendingChapterIds(chapters: readonly ChapterItem[]): string[] {
  return chapters.filter((c) => countWords(c.content) > 0 && c.publishStatus !== 'published').map((c) => c.id);
}

export function cleanTextForCopy(raw: string, autoClean: boolean, indent: boolean): string {
  return cleanChapterForPublish(raw, {
    autoCleanFormat: autoClean,
    indentParagraphs: indent,
  });
}

export function formatDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
