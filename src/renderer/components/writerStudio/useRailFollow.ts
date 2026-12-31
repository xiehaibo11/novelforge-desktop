import { useEffect, useRef, useState, type RefObject } from 'react';
import type { WriterStudioAll } from './writerStudioTypes';

export interface RailFollow {
  readonly listRef: RefObject<HTMLDivElement | null>;
  readonly handleRailScroll: () => void;
}

/** 目录跟着走：打开了哪一章、AI 写到了哪一章，就把它加载出来并滚到眼前；往下滚到底自动加载更多 */
export function useRailFollow({ filteredRailChapters, chapterRailLimit, setChapterRailLimit, activeChapter, writingChapterId }: Pick<WriterStudioAll, 'filteredRailChapters' | 'chapterRailLimit' | 'setChapterRailLimit' | 'activeChapter' | 'writingChapterId'>): RailFollow {
  const listRef = useRef<HTMLDivElement>(null);
  const [revealId, setRevealId] = useState<string | null>(null);
  const activeId = activeChapter?.id ?? null;

  // 分成两个：作者点开别的章时，不会被拉回 AI 正在写的那一章
  useEffect(() => setRevealId(activeId), [activeId]);
  useEffect(() => {
    if (writingChapterId) setRevealId(writingChapterId);
  }, [writingChapterId]);

  useEffect(() => {
    const list = listRef.current;
    const index = filteredRailChapters.findIndex((ch) => ch.id === revealId);
    if (!list || index < 0) return undefined;
    if (index >= chapterRailLimit) {
      setChapterRailLimit(index + 20);
      return undefined;
    }
    // 写作页藏在别的标签后面时滚不动，等它显示出来（有了高度）再滚
    const observer = new ResizeObserver(() => {
      if (list.clientHeight === 0) return;
      list.querySelector(`[data-chapter-id="${CSS.escape(filteredRailChapters[index].id)}"]`)?.scrollIntoView({ block: 'nearest' });
      setRevealId(null);
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [revealId, filteredRailChapters, chapterRailLimit, setChapterRailLimit]);

  function handleRailScroll(): void {
    const list = listRef.current;
    if (!list || filteredRailChapters.length <= chapterRailLimit) return;
    if (list.scrollHeight - list.scrollTop - list.clientHeight < 200) setChapterRailLimit(chapterRailLimit + 100);
  }

  return { listRef, handleRailScroll };
}
