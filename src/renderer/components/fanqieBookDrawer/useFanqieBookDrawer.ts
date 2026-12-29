// 番茄单书抽屉与内置分屏阅读器聚合状态 Hook（从 FanqieBookDrawer.tsx 抽离以保持视图入口 ≤ 180 行）。
import { useCallback, useEffect, useRef } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { DeconstructRequest, FanqieBook } from '@shared/types';
import { loadSavedBookNotes } from './drawerHelpers';
import { useDrawerEscapeKey } from './useDrawerEscapeKey';
import { useFanqieAuth } from './useFanqieAuth';
import { useFanqieDirectory } from './useFanqieDirectory';
import { useFanqieReader } from './useFanqieReader';
import { useFanqieReaderNotes } from './useFanqieReaderNotes';
import { useFanqieReaderSync } from './useFanqieReaderSync';

export interface UseFanqieBookDrawerParams {
  readonly api: DesktopApi;
  readonly book: FanqieBook;
  readonly onClose: () => void;
  readonly onDeconstructBook: (book: FanqieBook | DeconstructRequest['book']) => Promise<unknown>;
  readonly onNotify: (
    message: string,
    level?: 'success' | 'info' | 'error',
    action?: { label: string; onClick: () => void },
  ) => void;
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export function useFanqieBookDrawer({
  api,
  book,
  onClose,
  onDeconstructBook,
  onNotify,
}: UseFanqieBookDrawerParams) {
  const isMountedRef = useRef<boolean>(true);
  const notes = useFanqieReaderNotes(book);
  const dirState = useFanqieDirectory({
    api,
    book,
    isMountedRef,
    onNotify,
    onDeconstructBook,
    readerNotes: notes.readerNotes,
    setNotesSyncedHint: notes.setNotesSyncedHint,
  });

  const isOfflineBook = book.bookId.startsWith('fq-snap-') || book.source === 'offline-snapshot';
  const officialBookUrl =
    dirState.directory?.bookUrl ||
    (isOfflineBook ? '' : `https://fanqienovel.com/page/${encodeURIComponent(book.bookId)}`);

  const auth = useFanqieAuth({
    api,
    isMountedRef,
    onNotify,
    loadDirectory: dirState.loadDirectory,
  });

  const reader = useFanqieReader({
    api,
    book,
    isOfflineBook,
    officialBookUrl,
    directory: dirState.directory,
    onNotify,
    authStatus: auth.authStatus,
    refreshAuthStatus: auth.refreshAuthStatus,
    loadDirectory: dirState.loadDirectory,
  });

  const handleCloseDrawer = useCallback((): void => {
    void api.closeInAppReader();
    onClose();
  }, [api, onClose]);

  useEffect(() => {
    isMountedRef.current = true;
    dirState.setChapterQuery('');
    dirState.setFreeOnly(false);
    dirState.setDescending(false);
    reader.setReaderTarget(null);
    reader.setReaderError(null);
    notes.setReaderSidebarTab('chapters');
    notes.setReaderNotes(loadSavedBookNotes(book.bookId));
    notes.setNotesSyncedHint(null);
    void api.closeInAppReader();
    void auth.refreshAuthStatus();
    void dirState.loadDirectory(false);
    return () => {
      isMountedRef.current = false;
      void api.closeInAppReader();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, book.bookId, dirState.loadDirectory, auth.refreshAuthStatus]);

  useDrawerEscapeKey({
    readerTarget: reader.readerTarget,
    handleExitReaderMode: reader.handleExitReaderMode,
    handleCloseDrawer,
  });

  useFanqieReaderSync({
    api,
    isMountedRef,
    activeLiveUrl: reader.activeLiveUrl,
    readerSlotRef: reader.readerSlotRef,
    readerLoadSeqRef: reader.readerLoadSeqRef,
    readerRetryTick: reader.readerRetryTick,
    showReaderSidebar: reader.showReaderSidebar,
    setReaderLoading: reader.setReaderLoading,
    setReaderError: reader.setReaderError,
  });

  return {
    notes,
    isOfflineBook,
    officialBookUrl,
    handleCloseDrawer,
    ...dirState,
    ...auth,
    ...reader,
  };
}

export type FanqieBookDrawerController = ReturnType<typeof useFanqieBookDrawer>;
