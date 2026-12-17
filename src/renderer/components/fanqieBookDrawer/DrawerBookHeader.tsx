import { Flame, X, Star } from 'lucide-react';
import type { ReactElement } from 'react';
import type { FanqieBook } from '@shared/types';

export interface DrawerBookHeaderProps {
  book: FanqieBook;
  handleCloseDrawer: () => void;
}

/** 抽屉顶部书名、标签与关闭按钮 */
export function DrawerBookHeader({ book, handleCloseDrawer }: DrawerBookHeaderProps): ReactElement {
  return (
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
  );
}
