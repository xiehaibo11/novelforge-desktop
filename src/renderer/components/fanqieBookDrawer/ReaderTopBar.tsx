import { RefreshCw, X, ArrowLeft, ChevronLeft, ChevronRight, NotebookPen, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { FanqieBook, FanqieChapterMeta } from '@shared/types';

export interface ReaderTopBarProps {
  api: DesktopApi;
  book: FanqieBook;
  activeTitle: string;
  activeChapter: FanqieChapterMeta | null;
  showReaderSidebar: boolean;
  setShowReaderSidebar: Dispatch<SetStateAction<boolean>>;
  prevChapter: FanqieChapterMeta | null;
  nextChapter: FanqieChapterMeta | null;
  handleSelectChapter: (chapter: FanqieChapterMeta) => void;
  isOfflineBook: boolean;
  readerLoading: boolean;
  handleExitReaderMode: () => void;
  handleCloseDrawer: () => void;
  readerSidebarTab: 'chapters' | 'notes';
  setReaderSidebarTab: Dispatch<SetStateAction<'chapters' | 'notes'>>;
  readerNotes: string;
}

/** 阅读器顶部控制条（返回、目录开关、章节导航、刷新、关闭） */
export function ReaderTopBar({
  api,
  book,
  activeTitle,
  activeChapter,
  showReaderSidebar,
  setShowReaderSidebar,
  prevChapter,
  nextChapter,
  handleSelectChapter,
  isOfflineBook,
  readerLoading,
  handleExitReaderMode,
  handleCloseDrawer,
  readerSidebarTab,
  setReaderSidebarTab,
  readerNotes,
}: ReaderTopBarProps): ReactElement {
  return (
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

              <button
                type="button"
                onClick={() => {
                  setShowReaderSidebar(true);
                  setReaderSidebarTab((prev) => (prev === 'notes' ? 'chapters' : 'notes'));
                }}
                title="边读边记本书爽点、金手指与伏笔笔记，一键合并全书目录深度拆书"
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border shrink-0 transition-colors ${
                  showReaderSidebar && readerSidebarTab === 'notes'
                    ? 'bg-accent/15 text-accent border-accent/45'
                    : 'bg-panel hover:bg-canvas text-slate-300 border-border'
                }`}
              >
                <NotebookPen className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">边读边拆笔记</span>
                {readerNotes.trim().length > 0 && (
                  <span className="px-1 rounded text-[10px] font-mono bg-accent/20 text-accent">
                    {readerNotes.trim().length}字
                  </span>
                )}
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
  );
}
