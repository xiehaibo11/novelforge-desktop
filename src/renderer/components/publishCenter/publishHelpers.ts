import { chapterHold } from '@shared/chapterIntegrity';
import { MAX_PUBLISH_BATCH } from '@shared/constants';
import { cleanChapterForPublish } from '@shared/textFormat';
import type { ChapterItem } from '@shared/types';

export { countWords } from '../../app/chapterMetrics';

/** 待发的章：写了正文、还没发布。默认勾选和「全选」都只选这些 */
export function pendingChapterIds(chapters: readonly ChapterItem[]): string[] {
  return chapters.filter((c) => /\S/.test(c.content) && c.publishStatus !== 'published' && !chapterHold(c)).map((c) => c.id);
}

/** 受单次批量发布上限保护的默认勾选列表 */
export function cappedPendingChapterIds(chapters: readonly ChapterItem[]): string[] {
  return pendingChapterIds(chapters).slice(0, MAX_PUBLISH_BATCH);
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
