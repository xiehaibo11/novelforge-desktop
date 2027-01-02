import type { ReactElement } from 'react';
import type { FanqieBook } from '@shared/types';
import { ArrowRight, BookOpen, CheckCircle2, CheckSquare, Flame, GitMerge, ListOrdered, Sparkles, Square, Star } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Spinner } from '../ui/Spinner';
import { getRankMedalClass } from './formatters';
import type { SetState } from './types';

export interface BookResultCardProps {
  readonly book: FanqieBook;
  readonly deconstructingIds: string[];
  readonly setActiveDirectoryBook: SetState<FanqieBook | null>;
  readonly setCompanionSeedBook: SetState<FanqieBook | null>;
  readonly handleDeconstructBook: (book: FanqieBook) => Promise<unknown>;
  readonly deconstructedIdSet: Set<string>;
  readonly onJumpToFusion: () => void;
  readonly selectedBookIdSet: Set<string>;
  readonly handleToggleSelectBook: (bookId: string) => void;
}

export function BookResultCard({
  book,
  deconstructingIds,
  setActiveDirectoryBook,
  setCompanionSeedBook,
  handleDeconstructBook,
  deconstructedIdSet,
  onJumpToFusion,
  selectedBookIdSet,
  handleToggleSelectBook,
}: BookResultCardProps): ReactElement {
  const isAdded = deconstructedIdSet.has(book.bookId);
  const isDeconstructing = deconstructingIds.includes(book.bookId);
  const isSelected = selectedBookIdSet.has(book.bookId);
  const multiHits = book.matchedSources?.length ?? 0;
  return (
    <article
      key={book.bookId}
      className={`nf-radar-card p-5 rounded-2xl border transition-colors flex flex-col justify-between gap-4 ${
        isSelected
          ? 'bg-surface border-cyber/65 ring-1 ring-cyber/25'
          : isAdded
            ? 'bg-surface border-success/35'
            : multiHits >= 2
              ? 'bg-surface border-accent/40'
              : 'bg-surface border-border hover:border-slate-600'
      }`}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => setActiveDirectoryBook(book)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setActiveDirectoryBook(book);
          }
        }}
        title="点击查看完整简介与全书章节目录"
        className="group space-y-3 cursor-pointer text-left focus:outline-none"
      >
        {/* Top Row */}
        <div className="flex items-start gap-3">
          <IconButton
            size="sm"
            aria-label={isSelected ? `取消勾选 ${book.title}` : `勾选 ${book.title} 参与批量拆书`}
            title={isSelected ? '取消勾选' : '勾选参与批量拆书'}
            onClick={(e) => {
              e.stopPropagation();
              handleToggleSelectBook(book.bookId);
            }}
            className={`mt-1.5 p-1 border shrink-0 ${
              isSelected ? 'bg-cyber/15 border-cyber/50 text-cyber' : 'bg-panel border-border hover:text-slate-200 hover:border-slate-500'
            }`}
          >
            {isSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
          </IconButton>

          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center font-mono tabular-nums text-sm font-bold shrink-0 ${getRankMedalClass(
              book.rankPosition,
            )}`}
          >
            #{book.rankPosition}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-slate-100 group-hover:text-accent transition-colors leading-snug truncate">
                {book.title}
              </h3>
              <Badge tone={book.status === '连载中' ? 'success' : 'cyber'} size="sm" className="px-2 py-0.5 rounded-md font-medium">
                {book.status}
              </Badge>
              {multiHits >= 2 && (
                <Badge tone="accent" size="sm" className="px-2 py-0.5 rounded-md font-semibold">
                  跨 {multiHits} 榜霸榜
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
              <span>{book.author}</span>
              <span className="text-slate-600">·</span>
              <span className="text-cyber">{book.category}</span>
            </div>
          </div>
        </div>

        {/* Matched Public API Sources */}
        {book.matchedSources && book.matchedSources.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {book.matchedSources.slice(0, 4).map((src) => (
              <Badge key={`${book.bookId}-${src}`} tone="cyber" size="xs" className="font-mono text-[10px]">
                {src}
              </Badge>
            ))}
            {book.matchedSources.length > 4 && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono text-slate-400">+{book.matchedSources.length - 4} 榜</span>
            )}
          </div>
        )}

        {/* Metrics Row */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono tabular-nums">
          <Badge tone="neutral" size="md" className="px-2 py-1 gap-1 text-warning">
            <Star className="w-3.5 h-3.5 fill-warning text-warning" />
            {book.score.toFixed(1)}
          </Badge>
          <Badge tone="neutral" size="md" className="px-2 py-1 gap-1 text-accent-ink">
            <Flame className="w-3.5 h-3.5 text-accent" />
            {book.readCountText}
          </Badge>
          <Badge tone="neutral" size="md" className="px-2 py-1 gap-1 text-slate-300">
            <BookOpen className="w-3.5 h-3.5 text-slate-400" />
            {book.wordCountText}
          </Badge>
        </div>

        {/* Tags */}
        {book.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {book.tags.map((tag) => (
              <Badge key={`${book.bookId}-${tag}`} tone="neutral" size="xs" className="px-2 py-0.5 rounded-md text-[11px] bg-panel/90 text-slate-300">
                {tag}
              </Badge>
            ))}
          </div>
        )}

        {/* Abstract */}
        <p className="text-xs leading-relaxed text-slate-400 line-clamp-3">{book.abstract}</p>
      </div>

      {/* Card Footer CTA */}
      <div className="pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono text-slate-500">ID: {book.bookId}</span>
          <Button variant="secondary" size="xs" onClick={() => setActiveDirectoryBook(book)} className="text-cyber border-cyber/35 px-2.5 py-1">
            <ListOrdered className="w-3.5 h-3.5" />
            查看章节
          </Button>
          <Button
            variant="tinted"
            tone="accent"
            size="xs"
            title="以此书为主书，自动推荐相近高分书目一起融书"
            onClick={() => setCompanionSeedBook(book)}
            className="px-2.5 py-1"
          >
            <GitMerge className="w-3.5 h-3.5" />
            推荐融书
          </Button>
        </div>

        {isAdded ? (
          <div className="flex items-center gap-2">
            <Badge tone="success" size="md" className="px-2.5 py-1.5 rounded-lg font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              已在拆书库
            </Badge>
            <Button variant="secondary" size="sm" onClick={onJumpToFusion} className="text-cyber border-border">
              去融书台
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        ) : (
          <Button variant="primary" size="sm" onClick={() => void handleDeconstructBook(book)} disabled={isDeconstructing} className="px-3.5 py-1.5">
            {isDeconstructing ? <Spinner /> : <Sparkles className="w-3.5 h-3.5" />}
            {isDeconstructing ? '正在拆书分析…' : '一键拆书入库'}
          </Button>
        )}
      </div>
    </article>
  );
}
