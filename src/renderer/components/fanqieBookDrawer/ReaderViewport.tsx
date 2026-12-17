import { AlertCircle, Loader2, RefreshCw, BookOpen } from 'lucide-react';
import type { ReactElement, Dispatch, SetStateAction, RefObject } from 'react';
import type { FanqieBook } from '@shared/types';

export interface ReaderViewportProps {
  isOfflineBook: boolean;
  book: FanqieBook;
  activeTitle: string;
  readerSlotRef: RefObject<HTMLDivElement | null>;
  readerError: string | null;
  setReaderRetryTick: Dispatch<SetStateAction<number>>;
}

/** 阅读器右侧视口（离线样例正文，或原生 WebContentsView 的占位槽位） */
export function ReaderViewport({
  isOfflineBook,
  book,
  activeTitle,
  readerSlotRef,
  readerError,
  setReaderRetryTick,
}: ReaderViewportProps): ReactElement {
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
  );
}
