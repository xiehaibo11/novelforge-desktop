import type { ReactElement } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { DeconstructRequest, FanqieBook } from '@shared/types';
import { DrawerAccountBar } from './fanqieBookDrawer/DrawerAccountBar';
import { DrawerBookHeader } from './fanqieBookDrawer/DrawerBookHeader';
import { DrawerChapterList } from './fanqieBookDrawer/DrawerChapterList';
import { DrawerDirectoryToolbar } from './fanqieBookDrawer/DrawerDirectoryToolbar';
import { DrawerFilterRow } from './fanqieBookDrawer/DrawerFilterRow';
import { DrawerFooter } from './fanqieBookDrawer/DrawerFooter';
import { DrawerSynopsis } from './fanqieBookDrawer/DrawerSynopsis';
import { ReaderModeView } from './fanqieBookDrawer/ReaderModeView';
import {
  useFanqieBookDrawer,
  type FanqieBookDrawerController,
} from './fanqieBookDrawer/useFanqieBookDrawer';

export interface FanqieBookDrawerProps {
  api: DesktopApi;
  book: FanqieBook;
  isDeconstructed: boolean;
  isDeconstructing: boolean;
  onClose: () => void;
  onDeconstructBook: (book: FanqieBook | DeconstructRequest['book']) => Promise<unknown>;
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
  const c: FanqieBookDrawerController = useFanqieBookDrawer({
    api,
    book,
    onClose,
    onDeconstructBook,
    onNotify,
  });

  if (c.readerTarget) {
    return (
      <ReaderModeView
        api={api}
        book={book}
        readerTarget={c.readerTarget}
        isOfflineBook={c.isOfflineBook}
        handleCloseDrawer={c.handleCloseDrawer}
        handleExitReaderMode={c.handleExitReaderMode}
        showReaderSidebar={c.showReaderSidebar}
        setShowReaderSidebar={c.setShowReaderSidebar}
        chapterQuery={c.chapterQuery}
        setChapterQuery={c.setChapterQuery}
        setRenderLimit={c.setRenderLimit}
        freeOnly={c.freeOnly}
        setFreeOnly={c.setFreeOnly}
        directory={c.directory}
        descending={c.descending}
        setDescending={c.setDescending}
        displayedChapters={c.displayedChapters}
        filteredChapters={c.filteredChapters}
        handleSelectChapter={c.handleSelectChapter}
        prevChapter={c.prevChapter}
        nextChapter={c.nextChapter}
        readerLoading={c.readerLoading}
        readerError={c.readerError}
        setReaderRetryTick={c.setReaderRetryTick}
        readerSlotRef={c.readerSlotRef}
        allChaptersUnlocked={c.allChaptersUnlocked}
        authStatus={c.authStatus}
        notes={c.notes}
        isDeconstructing={isDeconstructing}
        isDeconstructed={isDeconstructed}
        handleDeconstructWithDirectory={c.handleDeconstructWithDirectory}
        onJumpToFusion={onJumpToFusion}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`${book.title} 章节目录`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) c.handleCloseDrawer();
      }}
    >
      <div className="w-full max-w-[740px] h-full bg-surface border-l border-border shadow-2xl flex flex-col overflow-hidden">
        <DrawerBookHeader book={book} handleCloseDrawer={c.handleCloseDrawer} />
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <DrawerSynopsis book={book} />
          <div className="px-5 py-3 border-b border-border bg-surface space-y-2.5 shrink-0">
            <DrawerDirectoryToolbar
              directory={c.directory}
              updateCadence={c.updateCadence}
              exportingDir={c.exportingDir}
              loading={c.loading}
              handleExportDirectory={c.handleExportDirectory}
              loadDirectory={c.loadDirectory}
              allChaptersUnlocked={c.allChaptersUnlocked}
              authStatus={c.authStatus}
            />
            <DrawerAccountBar
              isOfflineBook={c.isOfflineBook}
              authStatus={c.authStatus}
              loading={c.loading}
              loggingOut={c.loggingOut}
              loadDirectory={c.loadDirectory}
              handleLogoutFanqie={c.handleLogoutFanqie}
              handleOpenOfficialLoginInApp={c.handleOpenOfficialLoginInApp}
            />
            <DrawerFilterRow
              chapterQuery={c.chapterQuery}
              setChapterQuery={c.setChapterQuery}
              setRenderLimit={c.setRenderLimit}
              selectedVolume={c.selectedVolume}
              setSelectedVolume={c.setSelectedVolume}
              directory={c.directory}
              freeOnly={c.freeOnly}
              setFreeOnly={c.setFreeOnly}
              descending={c.descending}
              setDescending={c.setDescending}
              allChaptersUnlocked={c.allChaptersUnlocked}
            />
          </div>
          <DrawerChapterList
            loading={c.loading}
            errorMsg={c.errorMsg}
            loadDirectory={c.loadDirectory}
            officialBookUrl={c.officialBookUrl}
            handleOpenBookHomeInApp={c.handleOpenBookHomeInApp}
            chapterQuery={c.chapterQuery}
            setChapterQuery={c.setChapterQuery}
            freeOnly={c.freeOnly}
            setFreeOnly={c.setFreeOnly}
            selectedVolume={c.selectedVolume}
            setSelectedVolume={c.setSelectedVolume}
            setRenderLimit={c.setRenderLimit}
            directory={c.directory}
            filteredChapters={c.filteredChapters}
            displayedChapters={c.displayedChapters}
            isOfflineBook={c.isOfflineBook}
            handleSelectChapter={c.handleSelectChapter}
            allChaptersUnlocked={c.allChaptersUnlocked}
            authStatus={c.authStatus}
          />
        </div>
        <DrawerFooter
          book={book}
          onRecommendFusion={onRecommendFusion}
          handleCloseDrawer={c.handleCloseDrawer}
          handleOpenBookHomeInApp={c.handleOpenBookHomeInApp}
          isDeconstructed={isDeconstructed}
          onJumpToFusion={onJumpToFusion}
          isDeconstructing={isDeconstructing}
          handleDeconstructWithDirectory={c.handleDeconstructWithDirectory}
          allChaptersUnlocked={c.allChaptersUnlocked}
          directory={c.directory}
          readerNotes={c.notes.readerNotes}
        />
      </div>
    </div>
  );
}
