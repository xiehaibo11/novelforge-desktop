import { RefreshCw, X, ArrowLeft, ChevronLeft, ChevronRight, NotebookPen, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { FanqieBook, FanqieChapterMeta } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Spinner } from '../ui/Spinner';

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
  const notesOpen = showReaderSidebar && readerSidebarTab === 'notes';
  return (
    <div className="px-4 py-2.5 border-b border-border bg-surface flex flex-wrap items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <Button variant="secondary" size="sm" onClick={handleExitReaderMode} className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-200 shrink-0">
          <ArrowLeft className="w-3.5 h-3.5" />
          返回简介与目录
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowReaderSidebar((prev) => !prev)}
          title={showReaderSidebar ? '收起左侧章节目录' : '展开左侧章节目录'}
          className="px-2 py-1.5 rounded-lg text-xs font-medium text-slate-300 shrink-0"
        >
          {showReaderSidebar ? <PanelLeftClose className="w-3.5 h-3.5 text-cyber" /> : <PanelLeftOpen className="w-3.5 h-3.5 text-cyber" />}
          <span className="hidden md:inline">{showReaderSidebar ? '收起目录' : '章节目录'}</span>
        </Button>

        <Button
          variant={notesOpen ? 'tinted' : 'secondary'}
          tone="accent"
          size="sm"
          onClick={() => {
            setShowReaderSidebar(true);
            setReaderSidebarTab((prev) => (prev === 'notes' ? 'chapters' : 'notes'));
          }}
          title="边读边记本书爽点、金手指与伏笔笔记，一键合并全书目录深度拆书"
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium shrink-0"
        >
          <NotebookPen className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">边读边拆笔记</span>
          {readerNotes.trim().length > 0 && (
            <Badge tone="accent" size="xs" className="px-1 rounded font-mono text-[10px]">
              {readerNotes.trim().length}字
            </Badge>
          )}
        </Button>

        <div className="min-w-0 flex items-center gap-2 pl-1">
          {activeChapter && (
            <Badge tone="accent" size="xs" className="px-1.5 py-0.5 rounded font-mono font-semibold text-[11px] shrink-0">
              #{activeChapter.order}
            </Badge>
          )}
          <span className="text-xs font-semibold text-slate-100 truncate">{activeTitle}</span>
          <span className="hidden lg:inline text-[11px] text-slate-400 truncate">· {book.title}</span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {activeChapter && (
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={!prevChapter}
              onClick={() => prevChapter && handleSelectChapter(prevChapter)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-200"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              上一章
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!nextChapter}
              onClick={() => nextChapter && handleSelectChapter(nextChapter)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-200"
            >
              下一章
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </>
        )}

        {!isOfflineBook && (
          <IconButton
            size="md"
            aria-label="刷新当前章节"
            onClick={() => void api.reloadInAppReader()}
            className="p-1.5 rounded-lg bg-panel border border-border text-slate-300"
          >
            {readerLoading ? <Spinner className="w-3.5 h-3.5 text-accent" /> : <RefreshCw className="w-3.5 h-3.5" />}
          </IconButton>
        )}

        <IconButton size="md" aria-label="关闭阅读器" onClick={handleCloseDrawer} className="p-1.5 rounded-lg bg-panel border border-border">
          <X className="w-4 h-4" />
        </IconButton>
      </div>
    </div>
  );
}
