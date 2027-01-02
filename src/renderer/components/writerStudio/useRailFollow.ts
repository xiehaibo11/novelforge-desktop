import { useCallback, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import type { WriterStudioAll } from './writerStudioTypes';
import { railWindow, revealTop, type RailWindow } from './railWindow';

export interface RailFollow {
  readonly listRef: RefObject<HTMLDivElement | null>;
  readonly range: RailWindow;
  readonly handleRailScroll: () => void;
  readonly handleRailKey: (event: KeyboardEvent<HTMLDivElement>) => void;
}

type Options = Pick<WriterStudioAll, 'filteredRailChapters' | 'chapterRailLimit' | 'setChapterRailLimit'
  | 'activeChapter' | 'writingChapterId' | 'chapterRailQuery' | 'chapterRailVolume'>;

/** 按位置定位，无需先创建从首章到当前章的所有卡片。 */
export function useRailFollow({
  filteredRailChapters, chapterRailLimit, setChapterRailLimit, activeChapter, writingChapterId,
  chapterRailQuery, chapterRailVolume,
}: Options): RailFollow {
  const listRef = useRef<HTMLDivElement>(null);
  const activeId = activeChapter?.id ?? null;
  const [revealId, setRevealId] = useState<string | null>(null);
  const count = Math.min(chapterRailLimit, filteredRailChapters.length);
  const [range, setRange] = useState(() => railWindow(count, 0, 900));
  const focusId = useRef<string | null>(null);

  const measure = useCallback((): void => {
    const list = listRef.current;
    if (!list || !list.clientHeight) return;
    const next = railWindow(count, list.scrollTop, list.clientHeight);
    setRange((prev) => prev.start === next.start && prev.end === next.end ? prev : next);
  }, [count]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = 0;
    focusId.current = null;
    setRevealId(null);
  }, [chapterRailQuery, chapterRailVolume]);

  // 用户看别章时不强拉回正在生成的章，只有后台新开写一章时才跟随。
  useLayoutEffect(() => setRevealId(activeId), [activeId]);
  useLayoutEffect(() => {
    if (writingChapterId) setRevealId(writingChapterId);
  }, [writingChapterId]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const index = revealId ? filteredRailChapters.findIndex((c) => c.id === revealId) : -1;
    if (index >= chapterRailLimit) {
      setChapterRailLimit(index + 20);
      return;
    }
    const update = (): void => {
      // 隐藏页重新出现后才有高度，保留待定位的章号。
      if (!list.clientHeight) return;
      if (index >= 0) {
        list.scrollTop = revealTop(index, list.scrollTop, list.clientHeight);
        setRevealId(null);
      }
      measure();
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(list);
    return () => observer.disconnect();
  }, [revealId, filteredRailChapters, chapterRailLimit, setChapterRailLimit, measure, chapterRailQuery, chapterRailVolume]);

  useLayoutEffect(() => {
    if (!focusId.current || revealId) return;
    listRef.current?.querySelector<HTMLElement>(`[data-chapter-id="${CSS.escape(focusId.current)}"]`)?.focus({ preventScroll: true });
    focusId.current = null;
  }, [range, revealId]);

  function handleRailScroll(): void {
    measure();
    const list = listRef.current;
    if (!list || count >= filteredRailChapters.length) return;
    if (list.scrollHeight - list.scrollTop - list.clientHeight < 200) setChapterRailLimit(chapterRailLimit + 100);
  }

  function handleRailKey(event: KeyboardEvent<HTMLDivElement>): void {
    const id = (event.target as HTMLElement).dataset.chapterId;
    if (!id || event.altKey || event.metaKey || event.ctrlKey) return;
    const index = filteredRailChapters.findIndex((ch) => ch.id === id);
    const next = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: filteredRailChapters.length - 1 };
    if (!Object.hasOwn(next, event.key)) return;
    event.preventDefault();
    const target = filteredRailChapters[next[event.key as keyof typeof next]];
    if (!target || target.id === id) return;
    focusId.current = target.id;
    setRevealId(target.id);
  }

  return { listRef, range, handleRailScroll, handleRailKey };
}
