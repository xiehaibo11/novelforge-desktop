// 章节摘要是“已记账”的标志，必须和读者看到的正文属于同一版。
import type { ChapterItem, StoryLedger } from './types';

export function invalidateInheritedSummary(prev: ChapterItem | undefined, next: ChapterItem): ChapterItem {
  if (!prev || prev.content === next.content || !next.chapterSummary) return next;
  if (next.content.trim() && next.chapterSummary !== prev.chapterSummary) return next;
  const { chapterSummary: _obsolete, ...rest } = next;
  return rest;
}

/** 同一规则用于存档、工作区和写作页。按章节 ID 跟随删章后的重排，只移除改写过的那一章。 */
export function reconcileChapterEvents(
  ledger: StoryLedger,
  previous: readonly ChapterItem[],
  chapters: readonly ChapterItem[],
): StoryLedger {
  if (!ledger.chapterEvents.length) return ledger;
  const byId = new Map(chapters.map((ch) => [ch.id, ch]));
  const byNo = new Map(previous.map((ch) => [ch.chapterNo, ch]));
  let changed = false;
  const events = ledger.chapterEvents.flatMap((event) => {
    const before = byNo.get(event.chapterNo);
    if (!before) return [event];
    const after = byId.get(before.id);
    if (!after || (
      after.content !== before.content &&
      (!after.content.trim() || !after.chapterSummary || after.chapterSummary === before.chapterSummary ||
        event.summary !== after.chapterSummary.slice(0, 220))
    )) {
      changed = true;
      return [];
    }
    if (after.chapterNo === event.chapterNo && after.title === before.title) return [event];
    changed = true;
    return [{ ...event, chapterNo: after.chapterNo, title: after.title.slice(0, 64) }];
  });
  return changed ? { ...ledger, chapterEvents: events.sort((a, b) => a.chapterNo - b.chapterNo) } : ledger;
}
