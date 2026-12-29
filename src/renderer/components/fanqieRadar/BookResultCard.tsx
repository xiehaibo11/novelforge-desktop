import type { ReactElement } from 'react';
import type { FanqieBook } from '@shared/types';
import { ArrowRight, BookOpen, CheckCircle2, CheckSquare, Flame, GitMerge, ListOrdered, Loader2, Sparkles, Square, Star } from 'lucide-react';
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
      className={`p-5 rounded-2xl border transition-all flex flex-col justify-between gap-4 ${
        isSelected
          ? 'bg-surface border-cyber/65 ring-1 ring-cyber/25'
          : isAdded
            ? 'bg-surface border-emerald-500/35'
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
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleToggleSelectBook(book.bookId);
            }}
            aria-label={isSelected ? `取消勾选 ${book.title}` : `勾选 ${book.title} 参与批量拆书`}
            title={isSelected ? '取消勾选' : '勾选参与批量拆书'}
            className={`mt-1.5 p-1 rounded-lg border transition-colors shrink-0 ${
              isSelected
                ? 'bg-cyber/15 border-cyber/50 text-cyber'
                : 'bg-panel border-border text-slate-400 hover:text-slate-200 hover:border-slate-500'
            }`}
          >
            {isSelected ? (
              <CheckSquare className="w-4 h-4" />
            ) : (
              <Square className="w-4 h-4" />
            )}
          </button>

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
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium border shrink-0 ${
                  book.status === '连载中'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                }`}
              >
                {book.status}
              </span>
              {multiHits >= 2 && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-accent/20 text-orange-200 border border-accent/45 shrink-0">
                  跨 {multiHits} 榜霸榜
                </span>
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
              <span
                key={`${book.bookId}-${src}`}
                className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyber/10 text-sky-200 border border-cyber/25"
              >
                {src}
              </span>
            ))}
            {book.matchedSources.length > 4 && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono text-slate-400">
                +{book.matchedSources.length - 4} 榜
              </span>
            )}
          </div>
        )}

        {/* Metrics Row */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono tabular-nums">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-panel border border-border text-amber-300">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            {book.score.toFixed(1)}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-panel border border-border text-orange-200">
            <Flame className="w-3.5 h-3.5 text-accent" />
            {book.readCountText}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-panel border border-border text-slate-300">
            <BookOpen className="w-3.5 h-3.5 text-slate-400" />
            {book.wordCountText}
          </span>
        </div>

        {/* Tags */}
        {book.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {book.tags.map((tag) => (
              <span
                key={`${book.bookId}-${tag}`}
                className="px-2 py-0.5 rounded-md text-[11px] bg-panel/90 text-slate-300 border border-border/80"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Abstract */}
        <p className="text-xs leading-relaxed text-slate-400 line-clamp-3">
          {book.abstract}
        </p>
      </div>

      {/* Card Footer CTA */}
      <div className="pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono text-slate-500">ID: {book.bookId}</span>
          <button
            type="button"
            onClick={() => setActiveDirectoryBook(book)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-cyber border border-cyber/35 transition-colors"
          >
            <ListOrdered className="w-3.5 h-3.5" />
            查看章节
          </button>
          <button
            type="button"
            onClick={() => setCompanionSeedBook(book)}
            title="以此书为主书，自动推荐相近高分书目一起融书"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-accent/10 hover:bg-accent/20 text-accent border border-accent/35 transition-colors"
          >
            <GitMerge className="w-3.5 h-3.5" />
            推荐融书
          </button>
        </div>

        {isAdded ? (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <CheckCircle2 className="w-3.5 h-3.5" />
              已在拆书库
            </span>
            <button
              type="button"
              onClick={onJumpToFusion}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-cyber border border-border transition-colors"
            >
              去融书台
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void handleDeconstructBook(book)}
            disabled={isDeconstructing}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-accent/90 hover:bg-accent text-white transition-colors disabled:opacity-60"
          >
            {isDeconstructing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {isDeconstructing ? '正在拆书分析…' : '一键拆书入库'}
          </button>
        )}
      </div>
    </article>
  );
}
