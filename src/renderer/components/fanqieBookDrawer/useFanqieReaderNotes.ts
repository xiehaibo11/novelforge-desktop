import { useCallback, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { FanqieBook } from '@shared/types';
import { loadSavedBookNotes, persistBookNotes } from './drawerHelpers';

export interface FanqieReaderNotesState {
  readerSidebarTab: 'chapters' | 'notes';
  setReaderSidebarTab: Dispatch<SetStateAction<'chapters' | 'notes'>>;
  readerNotes: string;
  setReaderNotes: Dispatch<SetStateAction<string>>;
  notesSyncedHint: string | null;
  setNotesSyncedHint: Dispatch<SetStateAction<string | null>>;
  handleUpdateReaderNotes: (nextText: string) => void;
  handleAppendNoteSnippet: (snippet: string) => void;
}

export function useFanqieReaderNotes(book: FanqieBook): FanqieReaderNotesState {
  const [readerSidebarTab, setReaderSidebarTab] = useState<'chapters' | 'notes'>('chapters');
  const [readerNotes, setReaderNotes] = useState<string>(() => loadSavedBookNotes(book.bookId));
  const [notesSyncedHint, setNotesSyncedHint] = useState<string | null>(null);

  const handleUpdateReaderNotes = useCallback(
    (nextText: string): void => {
      setReaderNotes(nextText);
      setNotesSyncedHint(null);
      persistBookNotes(book.bookId, nextText);
    },
    [book.bookId],
  );

  const handleAppendNoteSnippet = useCallback(
    (snippet: string): void => {
      const next = readerNotes.trim().length > 0 ? `${readerNotes.trimEnd()}\n${snippet}` : snippet;
      handleUpdateReaderNotes(next);
    },
    [handleUpdateReaderNotes, readerNotes],
  );

  return {
    readerSidebarTab,
    setReaderSidebarTab,
    readerNotes,
    setReaderNotes,
    notesSyncedHint,
    setNotesSyncedHint,
    handleUpdateReaderNotes,
    handleAppendNoteSnippet,
  };
}
