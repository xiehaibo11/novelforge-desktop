import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownUp,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Flame,
  GitMerge,
  ListOrdered,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { DesktopApi } from '@shared/ipc';
import type {
  FanqieAuthSessionStatus,
  FanqieBook,
  FanqieBookDirectoryResponse,
  FanqieChapterMeta,
  ReaderBounds,
} from '@shared/types';

export interface FanqieBookDrawerProps {
  api: DesktopApi;
  book: FanqieBook;
  isDeconstructed: boolean;
  isDeconstructing: boolean;
  onClose: () => void;
  onDeconstructBook: (book: FanqieBook) => Promise<void>;
  onRecommendFusion?: (book: FanqieBook) => void;
  onJumpToFusion: () => void;
  onNotify: (
    message: string,
    level?: 'success' | 'info' | 'error',
    action?: { label: string; onClick: () => void },
  ) => void;
}

type ReaderTarget =
  | { readonly kind: 'chapter'; readonly chapter: FanqieChapterMeta }
  | { readonly kind: 'book-page'; readonly url: string; readonly title: string };

const INITIAL_RENDER_COUNT = 150;

function formatShortDate(iso?: string): string {
  if (!iso) {
    return '';
  }
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) {
    return '';
  }
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function estimateUpdateCadence(chapters: readonly FanqieChapterMeta[]): string | null {
  const dated = chapters
    .map((ch) => (ch.publishedAt ? new Date(ch.publishedAt).getTime() : Number.NaN))
    .filter((ts) => Number.isFinite(ts));
  if (dated.length < 4) {
    return null;
  }
  const recent = dated.slice(-12);
  const spanDays = (recent[recent.length - 1] - recent[0]) / (1000 * 60 * 60 * 24);
  if (spanDays <= 0.25) {
    return null;
  }
  const perDay = (recent.length - 1) / spanDays;
  if (perDay >= 1) {
    return `日均约 ${perDay.toFixed(1)} 章`;
  }
  const daysPerChapter = 1 / perDay;
  return `约 ${daysPerChapter.toFixed(1)} 天/章`;
}

function buildDirectoryExportMarkdown(
  book: FanqieBook,
  dir: FanqieBookDirectoryResponse,
): string {
  const lines = dir.chapters.map((ch) => {
    const dateStr = ch.publishedAt ? `（${formatShortDate(ch.publishedAt)}）` : '';
    const statusStr = ch.isFreeWebPreview ? '【试读章】' : '【App专享】';
    return `- ${ch.order}. ${ch.title} ${statusStr}${dateStr}`;
  });
  return [
    `# ${book.title} — 公开章节目录`,
    '',
    `- **作者**：${book.author}`,
    `- **分类**：${book.category} ｜ **评分**：${book.score.toFixed(1)} ｜ **热度**：${book.readCountText}`,
    `- **状态**：${book.status} ｜ **总章节数**：${dir.totalChapters} 章（试读 ${dir.freePreviewCount} 章）`,
    '',
    '## 作品简介',
    book.abstract,
    '',
    `## 章节目录（共 ${dir.chapters.length} 章）`,
    ...lines,
    '',
  ].join('\n');
}

function measureSlotBounds(el: HTMLDivElement | null): ReaderBounds | null {
  if (!el) {
    return null;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width < 120 || rect.height < 120) {
    return null;
  }
  return {
    x: Math.round(rect.left),
    y: Math.round(rect.top),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  };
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
  const requestSeqRef = useRef<number>(0);
  const readerLoadSeqRef = useRef<number>(0);
  const readerSlotRef = useRef<HTMLDivElement | null>(null);

  const [directory, setDirectory] = useState<FanqieBookDirectoryResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [chapterQuery, setChapterQuery] = useState<string>('');
  const [selectedVolume, setSelectedVolume] = useState<string>('ALL');
  const [freeOnly, setFreeOnly] = useState<boolean>(false);
  const [descending, setDescending] = useState<boolean>(false);
  const [renderLimit, setRenderLimit] = useState<number>(INITIAL_RENDER_COUNT);
  const [exportingDir, setExportingDir] = useState<boolean>(false);

  // In-app reader state (zero external browser jumps)
  const [readerTarget, setReaderTarget] = useState<ReaderTarget | null>(null);
  const [readerLoading, setReaderLoading] = useState<boolean>(false);
  const [readerError, setReaderError] = useState<string | null>(null);
  const [readerRetryTick, setReaderRetryTick] = useState<number>(0);
  const [showReaderSidebar, setShowReaderSidebar] = useState<boolean>(true);
  const [authStatus, setAuthStatus] = useState<FanqieAuthSessionStatus | null>(null);
  const [loggingOut, setLoggingOut] = useState<boolean>(false);

  const isOfflineBook = book.bookId.startsWith('fq-snap-') || book.source === 'offline-snapshot';
  const officialBookUrl =
    directory?.bookUrl ||
    (isOfflineBook
      ? ''
      : `https://fanqienovel.com/page/${encodeURIComponent(book.bookId)}`);

  const refreshAuthStatus = useCallback(async (): Promise<FanqieAuthSessionStatus | null> => {
    try {
      const res = await api.getFanqieAuthStatus();
      if (isMountedRef.current && res.ok) {
        setAuthStatus(res.data);
        return res.data;
      }
    } catch {
      // Ignore probe error
    }
    return null;
  }, [api]);

  const handleCloseDrawer = useCallback((): void => {
    void api.closeInAppReader();
    onClose();
  }, [api, onClose]);

  const loadDirectory = useCallback(
    async (forceRefresh: boolean): Promise<void> => {
      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await api.fetchFanqieDirectory(book.bookId, forceRefresh);
        if (!isMountedRef.current || requestSeqRef.current !== seq) {
          return;
        }
        if (res.ok) {
          setDirectory(res.data);
          setSelectedVolume('ALL');
          setRenderLimit(INITIAL_RENDER_COUNT);
        } else {
          setErrorMsg(res.error.message);
        }
      } catch (err: unknown) {
        if (!isMountedRef.current || requestSeqRef.current !== seq) {
          return;
        }
        setErrorMsg(err instanceof Error ? err.message : '加载公开章节目录失败');
      } finally {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setLoading(false);
        }
      }
    },
    [api, book.bookId],
  );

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

  useEffect(() => {
    isMountedRef.current = true;
    setChapterQuery('');
    setFreeOnly(false);
    setDescending(false);
    setReaderTarget(null);
    setReaderError(null);
    void api.closeInAppReader();
    void refreshAuthStatus();
    void loadDirectory(false);
    return () => {
      isMountedRef.current = false;
      void api.closeInAppReader();
    };
  }, [api, loadDirectory, refreshAuthStatus]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        if (readerTarget) {
          handleExitReaderMode();
        } else {
          handleCloseDrawer();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleCloseDrawer, handleExitReaderMode, readerTarget]);

  const activeLiveUrl = useMemo(() => {
    if (!readerTarget || isOfflineBook) {
      return null;
    }
    if (readerTarget.kind === 'chapter') {
      return readerTarget.chapter.readerUrl || null;
    }
    return readerTarget.url || null;
  }, [isOfflineBook, readerTarget]);

  // Mount & sync Electron native WebContentsView directly onto readerSlotRef
  useEffect(() => {
    if (!activeLiveUrl) {
      void api.closeInAppReader();
      return;
    }

    let cancelled = false;
    const seq = readerLoadSeqRef.current + 1;
    readerLoadSeqRef.current = seq;
    setReaderLoading(true);
    setReaderError(null);

    const openNow = async (): Promise<void> => {
      const bounds = measureSlotBounds(readerSlotRef.current);
      if (!bounds || cancelled) {
        return;
      }
      try {
        const res = await api.openInAppReader({ url: activeLiveUrl, bounds });
        if (cancelled || !isMountedRef.current || readerLoadSeqRef.current !== seq) {
          return;
        }
        if (!res.ok) {
          setReaderError(res.error.message);
        }
      } catch (err: unknown) {
        if (cancelled || !isMountedRef.current || readerLoadSeqRef.current !== seq) {
          return;
        }
        setReaderError(err instanceof Error ? err.message : '内嵌阅读器加载异常');
      } finally {
        if (!cancelled && isMountedRef.current && readerLoadSeqRef.current === seq) {
          setReaderLoading(false);
        }
      }
    };

    const rafId = window.requestAnimationFrame(() => {
      void openNow();
    });

    const syncBounds = (): void => {
      if (cancelled) {
        return;
      }
      const bounds = measureSlotBounds(readerSlotRef.current);
      if (bounds) {
        void api.resizeInAppReader(bounds);
      }
    };

    const observer = new ResizeObserver(syncBounds);
    if (readerSlotRef.current) {
      observer.observe(readerSlotRef.current);
    }
    window.addEventListener('resize', syncBounds);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', syncBounds);
    };
  }, [activeLiveUrl, api, readerRetryTick]);

  // Re-sync native WebContentsView bounds immediately when collapsing/expanding the left chapter rail
  useEffect(() => {
    if (!activeLiveUrl) {
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      const bounds = measureSlotBounds(readerSlotRef.current);
      if (bounds) {
        void api.resizeInAppReader(bounds);
      }
    });
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [activeLiveUrl, api, showReaderSidebar]);

  const filteredChapters = useMemo(() => {
    if (!directory) {
      return [];
    }
    const q = chapterQuery.trim().toLowerCase();
    const list = directory.chapters.filter((ch) => {
      if (selectedVolume !== 'ALL' && ch.volumeName !== selectedVolume) {
        return false;
      }
      if (freeOnly && !ch.isFreeWebPreview) {
        return false;
      }
      if (q.length > 0) {
        const hay = `${ch.order} 第${ch.order}章 ${ch.title} ${ch.volumeName}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
    return descending ? [...list].reverse() : list;
  }, [chapterQuery, descending, directory, freeOnly, selectedVolume]);

  const displayedChapters = useMemo(
    () => filteredChapters.slice(0, renderLimit),
    [filteredChapters, renderLimit],
  );

  const updateCadence = useMemo(
    () => (directory ? estimateUpdateCadence(directory.chapters) : null),
    [directory],
  );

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

  async function handleLogoutFanqie(): Promise<void> {
    setLoggingOut(true);
    try {
      const res = await api.logoutFanqieAuth();
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        setAuthStatus(res.data);
        onNotify('已退出番茄官方账号并清除本地持久化登录态', 'info');
        void loadDirectory(true);
      } else {
        onNotify(`退出失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setLoggingOut(false);
      }
    }
  }

  async function handleDeconstructWithDirectory(): Promise<void> {
    const topTitles = directory?.chapters
      .slice(0, 10)
      .map((ch) => `${ch.order}. ${ch.title}`)
      .join('；');
    const enrichedSample = [
      book.sampleText?.trim() || '',
      topTitles ? `【前10章公开目录节奏参考】${topTitles}` : '',
    ]
      .filter((s) => s.length > 0)
      .join('\n\n');

    await onDeconstructBook({
      ...book,
      ...(enrichedSample ? { sampleText: enrichedSample } : {}),
    });
  }

  async function handleExportDirectory(): Promise<void> {
    if (!directory || directory.chapters.length === 0) {
      return;
    }
    setExportingDir(true);
    try {
      const safeTitle = book.title.replace(/[《》\\/:*?"<>|]/g, '').trim() || book.bookId;
      const res = await api.exportTextFile({
        defaultFileName: `${safeTitle}-公开章节目录.md`,
        content: buildDirectoryExportMarkdown(book, directory),
        extension: 'md',
      });
      if (!isMountedRef.current) {
        return;
      }
      if (!res.ok) {
        onNotify(`导出目录失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(`公开章节目录已导出：${res.data.savedPath}`, 'success');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      onNotify(err instanceof Error ? err.message : '导出目录异常', 'error');
    } finally {
      if (isMountedRef.current) {
        setExportingDir(false);
      }
    }
  }

  // ============================================================================
  // Mode B: Split-Screen In-App Chapter Reader (stays 100% inside the desktop app)
  // ============================================================================
  if (readerTarget) {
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
          <div className="px-4 py-2.5 border-b border-border bg-surface flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <button
                type="button"
                onClick={handleExitReaderMode}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border shrink-0 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                返回简介与目录
              </button>

              <button
                type="button"
                onClick={() => setShowReaderSidebar((prev) => !prev)}
                title={showReaderSidebar ? '收起左侧章节目录' : '展开左侧章节目录'}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-300 border border-border shrink-0 transition-colors"
              >
                {showReaderSidebar ? (
                  <PanelLeftClose className="w-3.5 h-3.5 text-cyber" />
                ) : (
                  <PanelLeftOpen className="w-3.5 h-3.5 text-cyber" />
                )}
                <span className="hidden md:inline">{showReaderSidebar ? '收起目录' : '章节目录'}</span>
              </button>

              <div className="min-w-0 flex items-center gap-2 pl-1">
                {activeChapter && (
                  <span className="px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-accent/15 text-accent border border-accent/35 shrink-0">
                    #{activeChapter.order}
                  </span>
                )}
                <span className="text-xs font-semibold text-slate-100 truncate">
                  {activeTitle}
                </span>
                <span className="hidden lg:inline text-[11px] text-slate-400 truncate">
                  · {book.title}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {activeChapter && (
                <>
                  <button
                    type="button"
                    disabled={!prevChapter}
                    onClick={() => prevChapter && handleSelectChapter(prevChapter)}
                    className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    上一章
                  </button>
                  <button
                    type="button"
                    disabled={!nextChapter}
                    onClick={() => nextChapter && handleSelectChapter(nextChapter)}
                    className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-40"
                  >
                    下一章
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              {!isOfflineBook && (
                <button
                  type="button"
                  onClick={() => void api.reloadInAppReader()}
                  title="刷新当前章节"
                  className="p-1.5 rounded-lg bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${readerLoading ? 'animate-spin text-accent' : ''}`} />
                </button>
              )}

              <button
                type="button"
                onClick={handleCloseDrawer}
                aria-label="关闭阅读器"
                className="p-1.5 rounded-lg bg-panel hover:bg-canvas text-slate-400 hover:text-slate-100 border border-border transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Split Body: Left Compact Chapter Rail + Right Embedded Reader */}
          <div className="flex-1 min-h-0 flex overflow-hidden">
            {showReaderSidebar && (
              <aside className="w-[290px] shrink-0 border-r border-border bg-panel/50 flex flex-col min-h-0">
                <div className="p-2.5 border-b border-border space-y-2 shrink-0">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={chapterQuery}
                      onChange={(e) => {
                        setChapterQuery(e.target.value);
                        setRenderLimit(INITIAL_RENDER_COUNT);
                      }}
                      placeholder="快速搜章节…"
                      className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-surface border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60"
                    />
                    {chapterQuery && (
                      <button
                        type="button"
                        onClick={() => setChapterQuery('')}
                        aria-label="清空搜索"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setFreeOnly((prev) => !prev)}
                      className={`px-2 py-1 rounded-md border transition-colors ${
                        freeOnly
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                          : 'bg-surface text-slate-400 border-border'
                      }`}
                    >
                      仅看试读 ({directory?.freePreviewCount ?? 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDescending((prev) => !prev)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-surface text-slate-400 border border-border hover:text-slate-100"
                    >
                      <ArrowDownUp className="w-3 h-3" />
                      {descending ? '倒序' : '正序'}
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
                  {displayedChapters.map((ch) => {
                    const selected = activeChapter?.itemId === ch.itemId;
                    return (
                      <button
                        key={ch.itemId}
                        type="button"
                        onClick={() => handleSelectChapter(ch)}
                        className={`w-full px-2.5 py-2 rounded-lg text-left border transition-colors flex items-center justify-between gap-2 ${
                          selected
                            ? 'bg-accent/15 border-accent/55 text-accent font-semibold'
                            : 'bg-surface/80 hover:bg-surface border-transparent hover:border-border text-slate-200'
                        }`}
                      >
                        <span className="text-xs truncate">
                          <span className="font-mono text-[10px] opacity-65 mr-1.5">#{ch.order}</span>
                          {ch.title}
                        </span>
                        {ch.isFreeWebPreview ? (
                          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" title="可免费试读" />
                        ) : (
                          <Lock className="w-3 h-3 text-slate-500 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                  {filteredChapters.length > displayedChapters.length && (
                    <button
                      type="button"
                      onClick={() => setRenderLimit((prev) => prev + 200)}
                      className="w-full py-2 rounded-lg text-[11px] font-semibold bg-surface hover:bg-canvas text-cyber border border-border"
                    >
                      展开更多（余 {filteredChapters.length - displayedChapters.length} 章）
                    </button>
                  )}
                </div>
              </aside>
            )}

            {/* Right Reader Viewport */}
            <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-canvas relative">
              {isOfflineBook ? (
                <div className="flex-1 overflow-y-auto p-6">
                  <div className="max-w-2xl mx-auto bg-surface border border-border rounded-2xl p-6 space-y-4">
                    <div className="space-y-1 pb-3 border-b border-border">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-cyber/15 text-cyber border border-cyber/30">
                        <BookOpen className="w-3 h-3" />
                        离线样例书内置试读
                      </span>
                      <h3 className="text-lg font-bold text-slate-100">{activeTitle}</h3>
                      <p className="text-xs text-slate-400">
                        {book.title} · {book.author}
                      </p>
                    </div>
                    <p className="text-sm leading-8 text-slate-200 whitespace-pre-wrap">
                      {book.sampleText || book.abstract}
                    </p>
                    <p className="text-xs text-slate-400 pt-3 border-t border-border">
                      提示：当前为离线参考样例书目，联网抓取实时番茄榜单后可在应用内直接阅读真实章节。
                    </p>
                  </div>
                </div>
              ) : (
                <div ref={readerSlotRef} className="flex-1 min-h-0 w-full relative bg-surface">
                  {/* Underlying loading / error fallback rendered behind the native WebContentsView */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                    {readerError ? (
                      <>
                        <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
                          <AlertCircle className="w-5 h-5 text-rose-400" />
                        </div>
                        <p className="text-sm font-semibold text-slate-100">应用内阅读页加载失败</p>
                        <p className="text-xs text-slate-400 max-w-md">{readerError}</p>
                        <button
                          type="button"
                          onClick={() => setReaderRetryTick((prev) => prev + 1)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          重新加载
                        </button>
                      </>
                    ) : (
                      <>
                        <Loader2 className="w-6 h-6 animate-spin text-accent" />
                        <p className="text-xs font-medium text-slate-300">
                          正在应用内加载「{activeTitle}」…
                        </p>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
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
        <div className="px-5 py-4 border-b border-border bg-surface flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-lg text-xs font-mono font-bold bg-accent/15 text-accent border border-accent/35">
                #{book.rankPosition}
              </span>
              <h2 className="text-base font-bold text-slate-100 leading-snug break-words">
                {book.title}
              </h2>
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium border shrink-0 ${
                  book.status === '连载中'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                }`}
              >
                {book.status}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
              <span className="font-medium text-slate-200">{book.author}</span>
              <span>·</span>
              <span className="text-cyber font-medium">{book.category}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-amber-300">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {book.score.toFixed(1)}
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-orange-200">
                <Flame className="w-3.5 h-3.5 text-accent" />
                {book.readCountText}
              </span>
              <span className="font-mono tabular-nums text-slate-400">{book.wordCountText}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseDrawer}
            aria-label="关闭书籍目录"
            className="p-1.5 rounded-lg bg-panel hover:bg-canvas text-slate-400 hover:text-slate-100 border border-border shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Full Synopsis + Tags */}
          <div className="px-5 py-3.5 bg-panel/60 border-b border-border space-y-2.5 shrink-0 max-h-[210px] overflow-y-auto">
            <p className="text-xs leading-relaxed text-slate-200 whitespace-pre-wrap">
              {book.abstract}
            </p>
            {book.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {book.tags.map((tag) => (
                  <span
                    key={`${book.bookId}-drawer-${tag}`}
                    className="px-2 py-0.5 rounded-md text-[11px] bg-surface text-slate-300 border border-border"
                  >
                    {tag}
                  </span>
                ))}
                <span className="text-[11px] font-mono text-slate-500 ml-auto">
                  ID: {book.bookId}
                </span>
              </div>
            )}
          </div>

          {/* Chapter Directory Controls & Stats */}
          <div className="px-5 py-3 border-b border-border bg-surface space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100">
                  <ListOrdered className="w-4 h-4 text-accent" />
                  公开章节目录
                </span>
                {directory && (
                  <>
                    <span className="px-2 py-0.5 rounded-md font-mono tabular-nums text-[11px] bg-panel text-slate-200 border border-border">
                      共 {directory.totalChapters} 章
                    </span>
                    <span className="px-2 py-0.5 rounded-md font-mono tabular-nums text-[11px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                      可试读 {directory.freePreviewCount} 章
                    </span>
                    {updateCadence && (
                      <span className="px-2 py-0.5 rounded-md font-mono tabular-nums text-[11px] bg-cyber/10 text-cyber border border-cyber/30">
                        {updateCadence}
                      </span>
                    )}
                    {directory.latestUpdatedAt && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400">
                        <Clock className="w-3 h-3" />
                        更新 {formatShortDate(directory.latestUpdatedAt)}
                      </span>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleExportDirectory()}
                  disabled={exportingDir || !directory || directory.chapters.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors disabled:opacity-45"
                >
                  {exportingDir ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Download className="w-3 h-3 text-cyber" />
                  )}
                  导出目录
                </button>
                <button
                  type="button"
                  onClick={() => void loadDirectory(true)}
                  disabled={loading}
                  title="重新从番茄公开目录接口拉取最新章节"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors disabled:opacity-45"
                >
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin text-accent' : ''}`} />
                  刷新
                </button>
              </div>
            </div>

            {/* Persistent Official Account Session Bar */}
            {!isOfflineBook && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-panel/80 border border-border text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  {authStatus?.loggedIn ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="font-medium text-emerald-300 truncate">
                        番茄官方登录态已本地保存（重启免重登 · 按官方账号 SVIP 权益同步解锁）
                      </span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-3.5 h-3.5 text-cyber shrink-0" />
                      <span className="text-slate-400 truncate">
                        未保存官方登录态 · 登录后可持久保存扫码/手机号会话并同步 SVIP 网页畅读
                      </span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {authStatus?.loggedIn ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void loadDirectory(true)}
                        disabled={loading}
                        className="px-2 py-0.5 rounded-md bg-surface hover:bg-canvas text-cyber border border-cyber/35 transition-colors disabled:opacity-45"
                      >
                        同步账号权益
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleLogoutFanqie()}
                        disabled={loggingOut}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface hover:bg-canvas text-slate-400 hover:text-rose-400 border border-border transition-colors disabled:opacity-45"
                      >
                        <LogOut className="w-3 h-3" />
                        退出登录
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenOfficialLoginInApp}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors"
                    >
                      <LogIn className="w-3 h-3" />
                      扫码/手机号登录
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Filter & Sort Row */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={chapterQuery}
                  onChange={(e) => {
                    setChapterQuery(e.target.value);
                    setRenderLimit(INITIAL_RENDER_COUNT);
                  }}
                  placeholder="搜索章节号或章节标题…"
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60"
                />
                {chapterQuery && (
                  <button
                    type="button"
                    onClick={() => setChapterQuery('')}
                    aria-label="清空章节搜索"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {directory && directory.volumes.length > 1 && (
                <select
                  value={selectedVolume}
                  onChange={(e) => {
                    setSelectedVolume(e.target.value);
                    setRenderLimit(INITIAL_RENDER_COUNT);
                  }}
                  aria-label="筛选分卷"
                  className="px-2.5 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-200 focus:outline-none focus:border-accent/60 max-w-[160px]"
                >
                  <option value="ALL">全部分卷 ({directory.volumes.length})</option>
                  {directory.volumes.map((vol) => (
                    <option key={vol} value={vol}>
                      {vol}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => setFreeOnly((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  freeOnly
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/45'
                    : 'bg-panel text-slate-300 border-border hover:border-slate-500'
                }`}
              >
                仅看试读章节
              </button>

              <button
                type="button"
                onClick={() => setDescending((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors"
              >
                <ArrowDownUp className="w-3.5 h-3.5 text-cyber" />
                {descending ? '倒序（最新在前）' : '正序（首章在前）'}
              </button>
            </div>

            {directory?.warning && (
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{directory.warning}</span>
              </div>
            )}
          </div>

          {/* Scrollable Chapters List */}
          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3 bg-canvas/60">
            {loading ? (
              <div className="space-y-2 py-2">
                {Array.from({ length: 10 }, (_, idx) => (
                  <div
                    key={idx}
                    className="h-10 rounded-xl bg-surface border border-border animate-pulse px-3 flex items-center justify-between"
                  >
                    <div className="h-3.5 w-2/3 rounded bg-panel" />
                    <div className="h-4 w-16 rounded bg-panel" />
                  </div>
                ))}
              </div>
            ) : errorMsg ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 mx-auto flex items-center justify-center">
                  <AlertCircle className="w-5 h-5 text-rose-400" />
                </div>
                <div className="space-y-1 max-w-md mx-auto">
                  <p className="text-sm font-semibold text-slate-100">加载公开章节目录失败</p>
                  <p className="text-xs text-slate-400 leading-relaxed">{errorMsg}</p>
                </div>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void loadDirectory(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    重试加载目录
                  </button>
                  {officialBookUrl && (
                    <button
                      type="button"
                      onClick={handleOpenBookHomeInApp}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-panel hover:bg-surface text-cyber border border-cyber/40"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      应用内打开书籍主页
                    </button>
                  )}
                </div>
              </div>
            ) : filteredChapters.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-medium text-slate-200">未匹配到符合条件的章节</p>
                <p className="text-xs text-slate-400">
                  {chapterQuery || freeOnly || selectedVolume !== 'ALL'
                    ? '可以清空搜索关键词或关闭筛选条件重新查看。'
                    : '暂未返回公开章节条目。'}
                </p>
                {(chapterQuery || freeOnly || selectedVolume !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setChapterQuery('');
                      setFreeOnly(false);
                      setSelectedVolume('ALL');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-panel text-accent border border-border mt-1"
                  >
                    重置筛选
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                {displayedChapters.map((chapter) => {
                  const dateLabel = formatShortDate(chapter.publishedAt);
                  const showVol = directory && directory.volumes.length > 1;
                  return (
                    <button
                      key={chapter.itemId}
                      type="button"
                      onClick={() => handleSelectChapter(chapter)}
                      title="点击直接在应用内阅读此章"
                      className="group w-full px-3.5 py-2.5 rounded-xl bg-surface hover:bg-panel border border-border hover:border-accent/50 flex items-center justify-between gap-3 text-left transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="w-10 text-right font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                          #{chapter.order}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-slate-100 group-hover:text-accent truncate transition-colors">
                            {chapter.title}
                          </div>
                          {(showVol || dateLabel) && (
                            <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                              {showVol && <span className="truncate">{chapter.volumeName}</span>}
                              {dateLabel && (
                                <span className="font-mono tabular-nums shrink-0">{dateLabel}</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isOfflineBook ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-cyber/10 text-cyber border border-cyber/30">
                            <BookOpen className="w-3 h-3" />
                            应用内试读
                          </span>
                        ) : chapter.isFreeWebPreview ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-500/12 text-emerald-300 border border-emerald-500/30 group-hover:bg-emerald-500/20">
                            <BookOpen className="w-3 h-3" />
                            应用内阅读
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-panel text-slate-400 border border-border group-hover:border-accent/40 group-hover:text-accent">
                            <Lock className="w-2.5 h-2.5" />
                            应用内查看
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}

                {filteredChapters.length > displayedChapters.length && (
                  <div className="pt-2 pb-1 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRenderLimit((prev) => prev + 200)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-surface hover:bg-panel text-cyber border border-cyber/35 transition-colors"
                    >
                      再展开 200 章（剩余 {filteredChapters.length - displayedChapters.length} 章）
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenderLimit(filteredChapters.length)}
                      className="px-3.5 py-2 rounded-xl text-xs font-medium bg-panel hover:bg-surface text-slate-300 border border-border transition-colors"
                    >
                      显示全部 {filteredChapters.length} 章
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-5 py-3.5 border-t border-border bg-surface flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-slate-400 max-w-[340px] leading-snug">
            扫码/手机号登录态已自动持久保存；网页端第11章起权限由番茄官网按账号 SVIP 权益控制，普通免费账号完整阅读请使用番茄手机 App。
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {onRecommendFusion && (
              <button
                type="button"
                onClick={() => {
                  handleCloseDrawer();
                  onRecommendFusion(book);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-accent/15 hover:bg-accent/25 text-accent border border-accent/40 transition-colors"
              >
                <GitMerge className="w-3.5 h-3.5" />
                推荐相近书融书
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenBookHomeInApp}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-panel hover:bg-canvas text-cyber border border-cyber/40 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              应用内看本书主页
            </button>

            {isDeconstructed ? (
              <button
                type="button"
                onClick={() => {
                  handleCloseDrawer();
                  onJumpToFusion();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                已入库 · 去融书台
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleDeconstructWithDirectory()}
                disabled={isDeconstructing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-60"
              >
                {isDeconstructing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {isDeconstructing ? '正在拆书…' : '带前10章目录拆书入库'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
