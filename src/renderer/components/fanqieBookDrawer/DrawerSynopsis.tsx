import type { ReactElement } from 'react';
import type { FanqieBook } from '@shared/types';

export interface DrawerSynopsisProps {
  book: FanqieBook;
}

/** 抽屉简介与标签区 */
export function DrawerSynopsis({ book }: DrawerSynopsisProps): ReactElement {
  return (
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
  );
}
