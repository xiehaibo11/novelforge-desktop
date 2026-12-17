import { useCallback, useEffect, useRef } from 'react';
import type { DeconstructRequest, FanqieBook } from '@shared/types';
import { loadSavedBookNotes } from './fanqieBookDrawer/drawerHelpers';
import { useFanqieReaderNotes } from './fanqieBookDrawer/useFanqieReaderNotes';
import { useDrawerEscapeKey } from './fanqieBookDrawer/useDrawerEscapeKey';
import { useFanqieDirectory } from './fanqieBookDrawer/useFanqieDirectory';
import { useFanqieAuth } from './fanqieBookDrawer/useFanqieAuth';
import { useFanqieReader } from './fanqieBookDrawer/useFanqieReader';
import { useFanqieReaderSync } from './fanqieBookDrawer/useFanqieReaderSync';
import { ReaderModeView } from './fanqieBookDrawer/ReaderModeView';
import { DrawerBookHeader } from './fanqieBookDrawer/DrawerBookHeader';
import { DrawerSynopsis } from './fanqieBookDrawer/DrawerSynopsis';
import { DrawerDirectoryToolbar } from './fanqieBookDrawer/DrawerDirectoryToolbar';
import { DrawerAccountBar } from './fanqieBookDrawer/DrawerAccountBar';
import { DrawerFilterRow } from './fanqieBookDrawer/DrawerFilterRow';
import { DrawerChapterList } from './fanqieBookDrawer/DrawerChapterList';
import { DrawerFooter } from './fanqieBookDrawer/DrawerFooter';
import type { ReactElement } from 'react';
import type { DesktopApi } from '@shared/ipc';

export interface FanqieBookDrawerProps {
  api: DesktopApi;
  book: FanqieBook;
  isDeconstructed: boolean;
  isDeconstructing: boolean;
  onClose: () => void;
  onDeconstructBook: (book: FanqieBook | DeconstructRequest['book']) => Promise<void>;
  onRecommendFusion?: (book: FanqieBook) => void;
  onJumpToFusion: () => void;
  onNotify: (
    message: string,
    level?: 'success' | 'info' | 'error',
    action?: { label: string; onClick: () => void },
  ) => void;
}

export function FanqieBookDrawer({
  api,
  book,
  isDeconstructed,
  isDeconstructing,
  onClose,
  onDeconstructBook,
  onRecommendFusion,
  onJumpToFusion,
  onNotify,
}: FanqieBookDrawerProps): ReactElement {
  const isMountedRef = useRef<boolean>(true);
  const notes = useFanqieReaderNotes(book);
  const {
    directory,
    loading,
    errorMsg,
    loadDirectory,
    chapterQuery,
    setChapterQuery,
    selectedVolume,
    setSelectedVolume,
    freeOnly,
    setFreeOnly,
    descending,
    setDescending,
    setRenderLimit,
    exportingDir,
    filteredChapters,
    displayedChapters,
    updateCadence,
    handleDeconstructWithDirectory,
    handleExportDirectory,
    allChaptersUnlocked,
  } = useFanqieDirectory({ api, book, isMountedRef, onNotify, onDeconstructBook, readerNotes: notes.readerNotes, setNotesSyncedHint: notes.setNotesSyncedHint });

  const isOfflineBook = book.bookId.startsWith('fq-snap-') || book.source === 'offline-snapshot';
  const officialBookUrl =
    directory?.bookUrl ||
    (isOfflineBook
      ? ''
      : `https://fanqienovel.com/page/${encodeURIComponent(book.bookId)}`);

  const { authStatus, loggingOut, refreshAuthStatus, handleLogoutFanqie } = useFanqieAuth({ api, isMountedRef, onNotify, loadDirectory });

  const {
    readerTarget,
    setReaderTarget,
    readerLoading,
    setReaderLoading,
    readerError,
    setReaderError,
    readerRetryTick,
    setReaderRetryTick,
    showReaderSidebar,
    setShowReaderSidebar,
    readerLoadSeqRef,
    readerSlotRef,
    activeLiveUrl,
    prevChapter,
    nextChapter,
    handleSelectChapter,
    handleOpenBookHomeInApp,
    handleOpenOfficialLoginInApp,
    handleExitReaderMode,
  } = useFanqieReader({
    api,
    book,
    isOfflineBook,
    officialBookUrl,
    directory,
    onNotify,
    authStatus,
    refreshAuthStatus,
    loadDirectory,
  });

  const handleCloseDrawer = useCallback((): void => {
    void api.closeInAppReader();
    onClose();
  }, [api, onClose]);

  useEffect(() => {
    isMountedRef.current = true;
    setChapterQuery('');
    setFreeOnly(false);
    setDescending(false);
    setReaderTarget(null);
    setReaderError(null);
    notes.setReaderSidebarTab('chapters');
    notes.setReaderNotes(loadSavedBookNotes(book.bookId));
    notes.setNotesSyncedHint(null);
    void api.closeInAppReader();
    void refreshAuthStatus();
    void loadDirectory(false);
    return () => {
      isMountedRef.current = false;
      void api.closeInAppReader();
    };
  }, [api, book.bookId, loadDirectory, refreshAuthStatus]);

  useDrawerEscapeKey({ readerTarget, handleExitReaderMode, handleCloseDrawer });

  useFanqieReaderSync({
    api,
    isMountedRef,
    activeLiveUrl,
    readerSlotRef,
    readerLoadSeqRef,
    readerRetryTick,
    showReaderSidebar,
    setReaderLoading,
    setReaderError,
  });

  // ============================================================================
  // Mode B: Split-Screen In-App Chapter Reader (stays 100% inside the desktop app)
  // ============================================================================
  if (readerTarget) {
    return (
      <ReaderModeView
        api={api}
        book={book}
        readerTarget={readerTarget}
        isOfflineBook={isOfflineBook}
        handleCloseDrawer={handleCloseDrawer}
        handleExitReaderMode={handleExitReaderMode}
        showReaderSidebar={showReaderSidebar}
        setShowReaderSidebar={setShowReaderSidebar}
        chapterQuery={chapterQuery}
        setChapterQuery={setChapterQuery}
        setRenderLimit={setRenderLimit}
        freeOnly={freeOnly}
        setFreeOnly={setFreeOnly}
        directory={directory}
        descending={descending}
        setDescending={setDescending}
        displayedChapters={displayedChapters}
        filteredChapters={filteredChapters}
        handleSelectChapter={handleSelectChapter}
        prevChapter={prevChapter}
        nextChapter={nextChapter}
        readerLoading={readerLoading}
        readerError={readerError}
        setReaderRetryTick={setReaderRetryTick}
        readerSlotRef={readerSlotRef}
        allChaptersUnlocked={allChaptersUnlocked}
        authStatus={authStatus}
        notes={notes}
        isDeconstructing={isDeconstructing}
        isDeconstructed={isDeconstructed}
        handleDeconstructWithDirectory={handleDeconstructWithDirectory}
        onJumpToFusion={onJumpToFusion}
      />
    );
  }

  // ============================================================================
  // Mode A: Book Detail + Full Public Chapter Directory Slide-Over Drawer
  // ============================================================================
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`${book.title} 章节目录`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          handleCloseDrawer();
        }
      }}
    >
      <div className="w-full max-w-[740px] h-full bg-surface border-l border-border shadow-2xl flex flex-col overflow-hidden">
          {/* Sticky Drawer Header */}
          <DrawerBookHeader book={book} handleCloseDrawer={handleCloseDrawer} />


        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Full Synopsis + Tags */}
          <DrawerSynopsis book={book} />

          {/* Chapter Directory Controls & Stats */}
          <div className="px-5 py-3 border-b border-border bg-surface space-y-2.5 shrink-0">
          <DrawerDirectoryToolbar
            directory={directory}
            updateCadence={updateCadence}
            exportingDir={exportingDir}
            loading={loading}
            handleExportDirectory={handleExportDirectory}
            loadDirectory={loadDirectory}
            allChaptersUnlocked={allChaptersUnlocked}
            authStatus={authStatus}
          />

          {/* Persistent Official Account Session Bar */}
          <DrawerAccountBar
            isOfflineBook={isOfflineBook}
            authStatus={authStatus}
            loading={loading}
            loggingOut={loggingOut}
            loadDirectory={loadDirectory}
            handleLogoutFanqie={handleLogoutFanqie}
            handleOpenOfficialLoginInApp={handleOpenOfficialLoginInApp}
          />

          {/* Filter & Sort Row */}
          <DrawerFilterRow
            chapterQuery={chapterQuery}
            setChapterQuery={setChapterQuery}
            setRenderLimit={setRenderLimit}
            selectedVolume={selectedVolume}
            setSelectedVolume={setSelectedVolume}
            directory={directory}
            freeOnly={freeOnly}
            setFreeOnly={setFreeOnly}
            descending={descending}
            setDescending={setDescending}
            allChaptersUnlocked={allChaptersUnlocked}
          />
          </div>

          {/* Scrollable Chapters List */}
          <DrawerChapterList
            loading={loading}
            errorMsg={errorMsg}
            loadDirectory={loadDirectory}
            officialBookUrl={officialBookUrl}
            handleOpenBookHomeInApp={handleOpenBookHomeInApp}
            chapterQuery={chapterQuery}
            setChapterQuery={setChapterQuery}
            freeOnly={freeOnly}
            setFreeOnly={setFreeOnly}
            selectedVolume={selectedVolume}
            setSelectedVolume={setSelectedVolume}
            setRenderLimit={setRenderLimit}
            directory={directory}
            filteredChapters={filteredChapters}
            displayedChapters={displayedChapters}
            isOfflineBook={isOfflineBook}
            handleSelectChapter={handleSelectChapter}
            allChaptersUnlocked={allChaptersUnlocked}
            authStatus={authStatus}
          />
        </div>

        {/* Sticky Footer Actions */}
          <DrawerFooter
            book={book}
            onRecommendFusion={onRecommendFusion}
            handleCloseDrawer={handleCloseDrawer}
            handleOpenBookHomeInApp={handleOpenBookHomeInApp}
            isDeconstructed={isDeconstructed}
            onJumpToFusion={onJumpToFusion}
            isDeconstructing={isDeconstructing}
            handleDeconstructWithDirectory={handleDeconstructWithDirectory}
            allChaptersUnlocked={allChaptersUnlocked}
            directory={directory}
            readerNotes={notes.readerNotes}
          />
      </div>
    </div>
  );
}
