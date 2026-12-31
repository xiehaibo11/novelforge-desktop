import { Flame, X, Star } from 'lucide-react';
import type { ReactElement } from 'react';
import type { FanqieBook } from '@shared/types';
import { Badge } from '../ui/Badge';
import { IconButton } from '../ui/IconButton';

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
          <Badge tone="accent" size="md" className="px-2 py-0.5 rounded-lg font-mono font-bold">
            #{book.rankPosition}
          </Badge>
          <h2 className="text-base font-bold text-slate-100 leading-snug break-words">{book.title}</h2>
          <Badge tone={book.status === '连载中' ? 'success' : 'cyber'} size="sm" className="px-2 py-0.5 rounded-md font-medium shrink-0">
            {book.status}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
          <span className="font-medium text-slate-200">{book.author}</span>
          <span>·</span>
          <span className="text-cyber font-medium">{book.category}</span>
          <span>·</span>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-warning">
            <Star className="w-3.5 h-3.5 fill-warning text-warning" />
            {book.score.toFixed(1)}
          </span>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-accent-ink">
            <Flame className="w-3.5 h-3.5 text-accent" />
            {book.readCountText}
          </span>
          <span className="font-mono tabular-nums text-slate-400">{book.wordCountText}</span>
        </div>
      </div>

      <IconButton aria-label="关闭书籍目录" onClick={handleCloseDrawer} className="p-1.5 bg-panel border border-border shrink-0">
        <X className="w-4 h-4" />
      </IconButton>
    </div>
  );
}
