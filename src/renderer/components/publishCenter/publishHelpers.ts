import { cleanChapterForPublish } from '@shared/textFormat';

export function countWords(text: string): number {
  return text.replace(/\s+/g, '').length;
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
