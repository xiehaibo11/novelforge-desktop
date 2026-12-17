import { useMemo } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { DeconstructedBook, FanqieBook } from '@shared/types';
import type { RadarNotify, RadarViewState } from './types';

export interface BatchDeconstruct {
  readonly handleBatchDeconstruct: () => Promise<void>;
  readonly selectedBookIdSet: Set<string>;
  readonly selectedVisibleBooks: FanqieBook[];
  readonly handleToggleSelectBook: (bookId: string) => void;
  readonly handleToggleSelectAllVisible: () => void;
}

interface UseUseBatchDeconstructParams {
  readonly state: RadarViewState;
  readonly api: DesktopApi;
  readonly onBookDeconstructed: (book: DeconstructedBook) => void;
  readonly onNotify: RadarNotify;
  readonly onJumpToFusion: () => void;
  readonly onJumpToFusionWithBooks: (deconstructedIds: string[]) => void;
  readonly visibleBooks: FanqieBook[];
  readonly deconstructedIdSet: Set<string>;
}

export function useBatchDeconstruct({ state, api, onBookDeconstructed, onNotify, onJumpToFusion, onJumpToFusionWithBooks, visibleBooks, deconstructedIdSet }: UseUseBatchDeconstructParams): BatchDeconstruct {
  const { isMountedRef, useLlmDeconstruct, deconstructingIds, setBatchDeconstructing, selectedBookIds, setSelectedBookIds, setBatchProgress } = state;

  const selectedBookIdSet = useMemo(() => new Set(selectedBookIds), [selectedBookIds]);

  const selectedVisibleBooks = useMemo(
    () => visibleBooks.filter((b) => selectedBookIdSet.has(b.bookId)),
    [selectedBookIdSet, visibleBooks],
  );

  function handleToggleSelectBook(bookId: string): void {
    setSelectedBookIds((prev) =>
      prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [...prev, bookId],
    );
  }

  function handleToggleSelectAllVisible(): void {
    if (visibleBooks.length === 0) {
      return;
    }
    const allVisibleSelected = visibleBooks.every((b) => selectedBookIdSet.has(b.bookId));
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleBooks.map((b) => b.bookId));
      setSelectedBookIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedBookIds((prev) => {
        const merged = new Set(prev);
        for (const b of visibleBooks) {
          merged.add(b.bookId);
        }
        return Array.from(merged);
      });
    }
  }

  async function handleBatchDeconstruct(): Promise<void> {
    const hasCustomSelection = selectedVisibleBooks.length > 0;
    const candidates = hasCustomSelection
      ? selectedVisibleBooks.filter((b) => !deconstructingIds.includes(b.bookId))
      : visibleBooks
          .filter((b) => !deconstructedIdSet.has(b.bookId) && !deconstructingIds.includes(b.bookId))
          .slice(0, 10);

    if (candidates.length === 0) {
      onNotify(
        hasCustomSelection
          ? '所选书目正在拆书中，请稍候'
          : '当前列表前 10 本热门书均已在拆书库中（可勾选任意书目重新批量拆书）',
        'info',
      );
      return;
    }

    setBatchDeconstructing(true);
    setBatchProgress({ done: 0, total: candidates.length });
    const addedIds: string[] = [];
    try {
      for (let i = 0; i < candidates.length; i += 1) {
        const book = candidates[i];
        if (!isMountedRef.current) {
          return;
        }
        const res = await api.deconstructBook({
          book: {
            bookId: book.bookId,
            title: book.title,
            author: book.author,
            category: book.category,
            tags: book.tags,
            abstract: book.abstract,
            sampleText: book.sampleText,
          },
          useLlm: useLlmDeconstruct,
        });
        if (res.ok && isMountedRef.current) {
          onBookDeconstructed(res.data);
          addedIds.push(res.data.id);
        }
        if (isMountedRef.current) {
          setBatchProgress({ done: i + 1, total: candidates.length });
        }
      }
      if (isMountedRef.current && addedIds.length > 0) {
        if (hasCustomSelection) {
          setSelectedBookIds([]);
        }
        onNotify(
          `已批量拆书入库 ${addedIds.length} 本作品`,
          'success',
          addedIds.length >= 2
            ? {
                label: `直接用这 ${addedIds.length} 本融书 →`,
                onClick: () => onJumpToFusionWithBooks(addedIds),
              }
            : {
                label: '前往融书台 →',
                onClick: onJumpToFusion,
              },
        );
      }
    } finally {
      if (isMountedRef.current) {
        setBatchDeconstructing(false);
        setBatchProgress(null);
      }
    }
  }

  return {
    handleBatchDeconstruct,
    selectedBookIdSet,
    selectedVisibleBooks,
    handleToggleSelectBook,
    handleToggleSelectAllVisible,
  };
}
