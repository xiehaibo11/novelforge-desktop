import { AlertCircle, AppWindow, BookOpen } from 'lucide-react';
import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { FanqieBook } from '@shared/types';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';

export interface ReaderViewportProps {
  isOfflineBook: boolean;
  book: FanqieBook;
  activeTitle: string;
  readerLoading: boolean;
  readerError: string | null;
  setReaderRetryTick: Dispatch<SetStateAction<number>>;
}

/** 阅读器右侧视口：离线样例正文，或提示正文已在独立的番茄阅读窗口里打开 */
export function ReaderViewport({
  isOfflineBook,
  book,
  activeTitle,
  readerLoading,
  readerError,
  setReaderRetryTick,
}: ReaderViewportProps): ReactElement {
  const reopen = (): void => setReaderRetryTick((prev) => prev + 1);
  return (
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
            <p className="text-sm leading-8 text-slate-200 whitespace-pre-wrap">{book.sampleText || book.abstract}</p>
            <p className="text-xs text-slate-400 pt-3 border-t border-border">
              提示：当前为离线参考样例书目，联网抓取实时番茄榜单后可在应用内直接阅读真实章节。
            </p>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 w-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-surface">
          {readerError ? (
            <>
              <div className="w-11 h-11 rounded-2xl bg-danger/15 border border-danger/30 flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-danger" />
              </div>
              <p className="text-sm font-semibold text-slate-100">阅读窗口打开失败</p>
              <p className="text-xs text-slate-400 max-w-md">{readerError}</p>
              <Button variant="primary" size="sm" onClick={reopen} className="px-3.5 py-2 rounded-lg">
                <AppWindow className="w-3.5 h-3.5" />
                重新打开阅读窗口
              </Button>
            </>
          ) : readerLoading ? (
            <>
              <Spinner className="w-6 h-6 text-accent" />
              <p className="text-xs font-medium text-slate-300">正在打开「{activeTitle}」的阅读窗口…</p>
            </>
          ) : (
            <>
              <div className="w-11 h-11 rounded-2xl bg-cyber/15 border border-cyber/30 flex items-center justify-center">
                <AppWindow className="w-5 h-5 text-cyber" />
              </div>
              <p className="text-sm font-semibold text-slate-100">「{activeTitle}」已在番茄阅读窗口中打开</p>
              <p className="text-xs text-slate-400 max-w-md leading-relaxed">
                正文在单独的阅读窗口里显示。在这里点其他章节，阅读窗口会跳到那一章；关掉阅读窗口后，点下面的按钮可以再打开。
              </p>
              <Button variant="secondary" size="sm" onClick={reopen} className="px-3.5 py-2 rounded-lg text-cyber border-cyber/40">
                <AppWindow className="w-3.5 h-3.5" />
                再次打开阅读窗口
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
