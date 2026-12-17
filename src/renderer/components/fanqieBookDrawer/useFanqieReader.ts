import { useCallback, useMemo, useRef, useState } from 'react';
import type { Dispatch, SetStateAction, RefObject } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { FanqieAuthSessionStatus, FanqieBook, FanqieBookDirectoryResponse, FanqieChapterMeta } from '@shared/types';
import type { ReaderTarget } from './drawerHelpers';

export interface FanqieReaderOptions {
  api: DesktopApi;
  book: FanqieBook;
  isOfflineBook: boolean;
  officialBookUrl: string;
  directory: FanqieBookDirectoryResponse | null;
  onNotify: (
    message: string,
    level?: 'success' | 'info' | 'error',
    action?: { label: string; onClick: () => void },
  ) => void;
  authStatus: FanqieAuthSessionStatus | null;
  refreshAuthStatus: () => Promise<FanqieAuthSessionStatus | null>;
  loadDirectory: (forceRefresh: boolean) => Promise<void>;
}

export interface FanqieReaderState {
  readerTarget: ReaderTarget | null;
  setReaderTarget: Dispatch<SetStateAction<ReaderTarget | null>>;
  readerLoading: boolean;
  setReaderLoading: Dispatch<SetStateAction<boolean>>;
  readerError: string | null;
  setReaderError: Dispatch<SetStateAction<string | null>>;
  readerRetryTick: number;
  setReaderRetryTick: Dispatch<SetStateAction<number>>;
  showReaderSidebar: boolean;
  setShowReaderSidebar: Dispatch<SetStateAction<boolean>>;
  readerLoadSeqRef: RefObject<number>;
  readerSlotRef: RefObject<HTMLDivElement | null>;
  activeLiveUrl: string | null;
  prevChapter: FanqieChapterMeta | null;
  nextChapter: FanqieChapterMeta | null;
  handleSelectChapter: (chapter: FanqieChapterMeta) => void;
  handleOpenBookHomeInApp: () => void;
  handleOpenOfficialLoginInApp: () => void;
  handleExitReaderMode: () => void;
}

export function useFanqieReader({
  api,
  book,
  isOfflineBook,
  officialBookUrl,
  directory,
  onNotify,
  authStatus,
  refreshAuthStatus,
  loadDirectory,
}: FanqieReaderOptions): FanqieReaderState {
  const readerLoadSeqRef = useRef<number>(0);
  const readerSlotRef = useRef<HTMLDivElement | null>(null);

  // In-app reader state (zero external browser jumps)
  const [readerTarget, setReaderTarget] = useState<ReaderTarget | null>(null);
  const [readerLoading, setReaderLoading] = useState<boolean>(false);
  const [readerError, setReaderError] = useState<string | null>(null);
  const [readerRetryTick, setReaderRetryTick] = useState<number>(0);
  const [showReaderSidebar, setShowReaderSidebar] = useState<boolean>(true);

  const handleExitReaderMode = useCallback((): void => {
    readerLoadSeqRef.current += 1;
    setReaderTarget(null);
    setReaderError(null);
    setReaderLoading(false);
    void api.closeInAppReader();
    // 退出阅读视图后自动检查官方登录态并同步目录真实解锁状态
    void refreshAuthStatus().then((nextStatus) => {
      if (nextStatus && nextStatus.loggedIn !== authStatus?.loggedIn) {
        void loadDirectory(true);
      }
    });
  }, [api, authStatus?.loggedIn, loadDirectory, refreshAuthStatus]);

  const activeLiveUrl = useMemo(() => {
    if (!readerTarget || isOfflineBook) {
      return null;
    }
    if (readerTarget.kind === 'chapter') {
      return readerTarget.chapter.readerUrl || null;
    }
    return readerTarget.url || null;
  }, [isOfflineBook, readerTarget]);

  const activeChapterIndex = useMemo(() => {
    if (!directory || !readerTarget || readerTarget.kind !== 'chapter') {
      return -1;
    }
    return directory.chapters.findIndex((ch) => ch.itemId === readerTarget.chapter.itemId);
  }, [directory, readerTarget]);

  const prevChapter =
    directory && activeChapterIndex > 0 ? directory.chapters[activeChapterIndex - 1] : null;
  const nextChapter =
    directory && activeChapterIndex >= 0 && activeChapterIndex < directory.chapters.length - 1
      ? directory.chapters[activeChapterIndex + 1]
      : null;

  function handleSelectChapter(chapter: FanqieChapterMeta): void {
    setReaderTarget({ kind: 'chapter', chapter });
  }

  function handleOpenBookHomeInApp(): void {
    if (!officialBookUrl) {
      if (directory && directory.chapters[0]) {
        setReaderTarget({ kind: 'chapter', chapter: directory.chapters[0] });
      }
      return;
    }
    setReaderTarget({
      kind: 'book-page',
      url: officialBookUrl,
      title: `${book.title} · 书籍主页`,
    });
  }

  function handleOpenOfficialLoginInApp(): void {
    setReaderTarget({
      kind: 'book-page',
      url: officialBookUrl || 'https://fanqienovel.com/',
      title: '番茄小说官方登录（扫码 / 手机号登录，自动持久保存会话）',
    });
    onNotify('请在右侧番茄官网页面完成扫码或手机号登录，登录态将自动本地持久化保存', 'info');
  }

  return {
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
  };
}
