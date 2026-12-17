import { ReaderTopBar } from './ReaderTopBar';
import { ReaderChapterRail } from './ReaderChapterRail';
import { ReaderViewport } from './ReaderViewport';
import type { ReactElement, Dispatch, SetStateAction, RefObject } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { FanqieAuthSessionStatus, FanqieBook, FanqieBookDirectoryResponse, FanqieChapterMeta } from '@shared/types';
import type { ReaderTarget } from './drawerHelpers';
import type { FanqieReaderNotesState } from './useFanqieReaderNotes';

export interface ReaderModeViewProps {
  api: DesktopApi;
  book: FanqieBook;
  readerTarget: ReaderTarget;
  isOfflineBook: boolean;
  handleCloseDrawer: () => void;
  handleExitReaderMode: () => void;
  showReaderSidebar: boolean;
  setShowReaderSidebar: Dispatch<SetStateAction<boolean>>;
  chapterQuery: string;
  setChapterQuery: Dispatch<SetStateAction<string>>;
  setRenderLimit: Dispatch<SetStateAction<number>>;
  freeOnly: boolean;
  setFreeOnly: Dispatch<SetStateAction<boolean>>;
  directory: FanqieBookDirectoryResponse | null;
  descending: boolean;
  setDescending: Dispatch<SetStateAction<boolean>>;
  displayedChapters: FanqieChapterMeta[];
  filteredChapters: FanqieChapterMeta[];
  handleSelectChapter: (chapter: FanqieChapterMeta) => void;
  prevChapter: FanqieChapterMeta | null;
  nextChapter: FanqieChapterMeta | null;
  readerLoading: boolean;
  readerError: string | null;
  setReaderRetryTick: Dispatch<SetStateAction<number>>;
  readerSlotRef: RefObject<HTMLDivElement | null>;
  allChaptersUnlocked: boolean;
  authStatus: FanqieAuthSessionStatus | null;
  notes: FanqieReaderNotesState;
  isDeconstructing: boolean;
  isDeconstructed: boolean;
  handleDeconstructWithDirectory: () => Promise<void>;
  onJumpToFusion: () => void;
}

/** Mode B：左右分栏的应用内章节阅读器外壳 */
export function ReaderModeView({
  api,
  book,
  readerTarget,
  isOfflineBook,
  handleCloseDrawer,
  handleExitReaderMode,
  showReaderSidebar,
  setShowReaderSidebar,
  chapterQuery,
  setChapterQuery,
  setRenderLimit,
  freeOnly,
  setFreeOnly,
  directory,
  descending,
  setDescending,
  displayedChapters,
  filteredChapters,
  handleSelectChapter,
  prevChapter,
  nextChapter,
  readerLoading,
  readerError,
  setReaderRetryTick,
  readerSlotRef,
  allChaptersUnlocked,
  authStatus,
  notes,
  isDeconstructing,
  isDeconstructed,
  handleDeconstructWithDirectory,
  onJumpToFusion,
}: ReaderModeViewProps): ReactElement {
  const { readerSidebarTab, setReaderSidebarTab, readerNotes, handleUpdateReaderNotes, handleAppendNoteSnippet, notesSyncedHint } = notes;
  const activeTitle =
      readerTarget.kind === 'chapter' ? readerTarget.chapter.title : readerTarget.title;
  const activeChapter = readerTarget.kind === 'chapter' ? readerTarget.chapter : null;

  return (
      <div
        className="fixed inset-0 z-50 p-3 pt-11 flex items-stretch justify-center bg-black/45 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-label={`${book.title} 应用内阅读器`}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            handleCloseDrawer();
          }
        }}
      >
        <div className="w-full h-full max-w-[1340px] rounded-2xl bg-surface border border-border shadow-2xl flex flex-col overflow-hidden">
          {/* Reader Top Control Bar */}
          <ReaderTopBar
            api={api}
            book={book}
            activeTitle={activeTitle}
            activeChapter={activeChapter}
            showReaderSidebar={showReaderSidebar}
            setShowReaderSidebar={setShowReaderSidebar}
            prevChapter={prevChapter}
            nextChapter={nextChapter}
            handleSelectChapter={handleSelectChapter}
            isOfflineBook={isOfflineBook}
            readerLoading={readerLoading}
            handleExitReaderMode={handleExitReaderMode}
            handleCloseDrawer={handleCloseDrawer}
            readerSidebarTab={readerSidebarTab}
            setReaderSidebarTab={setReaderSidebarTab}
            readerNotes={readerNotes}
          />

          {/* Split Body: Left Compact Chapter Rail + Right Embedded Reader */}
          <div className="flex-1 min-h-0 flex overflow-hidden">
          <ReaderChapterRail
            showReaderSidebar={showReaderSidebar}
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
            activeChapter={activeChapter}
            handleSelectChapter={handleSelectChapter}
            allChaptersUnlocked={allChaptersUnlocked}
            authStatus={authStatus}
            readerSidebarTab={readerSidebarTab}
            setReaderSidebarTab={setReaderSidebarTab}
            readerNotes={readerNotes}
            handleUpdateReaderNotes={handleUpdateReaderNotes}
            handleAppendNoteSnippet={handleAppendNoteSnippet}
            notesSyncedHint={notesSyncedHint}
            isDeconstructing={isDeconstructing}
            isDeconstructed={isDeconstructed}
            handleDeconstructWithDirectory={handleDeconstructWithDirectory}
            handleCloseDrawer={handleCloseDrawer}
            onJumpToFusion={onJumpToFusion}
          />

          {/* Right Reader Viewport */}
          <ReaderViewport
            isOfflineBook={isOfflineBook}
            book={book}
            activeTitle={activeTitle}
            readerSlotRef={readerSlotRef}
            readerError={readerError}
            setReaderRetryTick={setReaderRetryTick}
          />
          </div>
        </div>
      </div>
  );
}
