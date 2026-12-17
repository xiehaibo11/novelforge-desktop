import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { DeconstructedBook, FusionElementMapping } from '@shared/types';

export interface FusionSelectionState {
  readonly pickDefaultSelection: (books: DeconstructedBook[]) => string[];
  readonly selectedIds: string[];
  readonly setSelectedIds: Dispatch<SetStateAction<string[]>>;
  readonly elementMapping: FusionElementMapping;
  readonly setElementMapping: Dispatch<SetStateAction<FusionElementMapping>>;
  readonly removingId: string | null;
  readonly selectedBooks: DeconstructedBook[];
  readonly resolvedReferenceBook: DeconstructedBook | null;
  readonly refBookChapterCount: number;
  readonly handleToggleSelect: (bookId: string) => void;
  readonly handleToggleSelectAll: () => void;
  readonly handleDeleteBook: (id: string) => Promise<void>;
}

interface UseFusionSelectionParams {
  readonly deconstructedBooks: DeconstructedBook[];
  readonly isMountedRef: RefObject<boolean>;
  readonly onRemoveBook: (id: string) => Promise<void>;
  readonly referenceBookId: string;
}

export function useFusionSelection({
  deconstructedBooks,
  isMountedRef,
  onRemoveBook,
  referenceBookId,
}: UseFusionSelectionParams): FusionSelectionState {
  const pickDefaultSelection = useCallback((books: DeconstructedBook[]): string[] => {
    const userBooks = books.filter((b) => !b.id.startsWith('starter-decon-'));
    const pool = userBooks.length > 0 ? userBooks : books;
    return pool.slice(0, Math.min(3, pool.length)).map((book) => book.id);
  }, []);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    pickDefaultSelection(deconstructedBooks)
  );

  const [elementMapping, setElementMapping] = useState<FusionElementMapping>({});
  const [removingId, setRemovingId] = useState<string | null>(null);

  // Prune stale elementMapping entries when selectedIds changes
  useEffect(() => {
    const selectedSet = new Set(selectedIds);
    setElementMapping((prev) => {
      const next: FusionElementMapping = {
        ...(prev.worldSourceId && selectedSet.has(prev.worldSourceId)
          ? { worldSourceId: prev.worldSourceId }
          : {}),
        ...(prev.goldenFingerSourceId && selectedSet.has(prev.goldenFingerSourceId)
          ? { goldenFingerSourceId: prev.goldenFingerSourceId }
          : {}),
        ...(prev.pacingSourceId && selectedSet.has(prev.pacingSourceId)
          ? { pacingSourceId: prev.pacingSourceId }
          : {}),
        ...(prev.comedySourceId && selectedSet.has(prev.comedySourceId)
          ? { comedySourceId: prev.comedySourceId }
          : {}),
      };
      const same =
        next.worldSourceId === prev.worldSourceId &&
        next.goldenFingerSourceId === prev.goldenFingerSourceId &&
        next.pacingSourceId === prev.pacingSourceId &&
        next.comedySourceId === prev.comedySourceId;
      return same ? prev : next;
    });
  }, [selectedIds]);

  const selectedBooks = useMemo(
    () =>
      selectedIds
        .map((id) => deconstructedBooks.find((b) => b.id === id))
        .filter((b): b is DeconstructedBook => Boolean(b)),
    [deconstructedBooks, selectedIds],
  );

  const resolvedReferenceBook = useMemo(() => {
    if (selectedBooks.length === 0) return null;
    if (referenceBookId) {
      const explicit = selectedBooks.find((b) => b.id === referenceBookId);
      if (explicit) return explicit;
    }
    return (
      selectedBooks.find((b) => (b.sourceChapterCount ?? b.sourceChapters?.length ?? 0) > 0) ??
      selectedBooks[0]
    );
  }, [referenceBookId, selectedBooks]);

  const refBookChapterCount =
    resolvedReferenceBook?.sourceChapterCount ??
    resolvedReferenceBook?.sourceChapters?.length ??
    0;

  function handleToggleSelect(bookId: string): void {
    setSelectedIds((prev) =>
      prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [...prev, bookId]
    );
  }

  function handleToggleSelectAll(): void {
    if (selectedIds.length === deconstructedBooks.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(deconstructedBooks.map((book) => book.id));
    }
  }

  async function handleDeleteBook(id: string): Promise<void> {
    setRemovingId(id);
    try {
      await onRemoveBook(id);
    } finally {
      if (isMountedRef.current) {
        setRemovingId(null);
      }
    }
  }

  return {
    pickDefaultSelection,
    selectedIds,
    setSelectedIds,
    elementMapping,
    setElementMapping,
    removingId,
    selectedBooks,
    resolvedReferenceBook,
    refBookChapterCount,
    handleToggleSelect,
    handleToggleSelectAll,
    handleDeleteBook,
  };
}
