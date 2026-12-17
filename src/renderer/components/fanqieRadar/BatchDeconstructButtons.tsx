import type { ReactElement } from 'react';
import type { FanqieBook } from '@shared/types';
import { CheckSquare, Loader2, Sparkles, Square } from 'lucide-react';
import type { SetState } from './types';

export interface BatchDeconstructButtonsProps {
  readonly visibleBooks: FanqieBook[];
  readonly selectedVisibleBooks: FanqieBook[];
  readonly selectedBookIdSet: Set<string>;
  readonly batchDeconstructing: boolean;
  readonly batchProgress: { done: number; total: number } | null;
  readonly setSelectedBookIds: SetState<string[]>;
  readonly handleToggleSelectAllVisible: () => void;
  readonly handleBatchDeconstruct: () => Promise<void>;
}

export function BatchDeconstructButtons({
  visibleBooks,
  selectedVisibleBooks,
  selectedBookIdSet,
  batchDeconstructing,
  batchProgress,
  setSelectedBookIds,
  handleToggleSelectAllVisible,
  handleBatchDeconstruct,
}: BatchDeconstructButtonsProps): ReactElement {
  return (
    <>
      <button
        type="button"
        onClick={handleToggleSelectAllVisible}
        disabled={visibleBooks.length === 0 || batchDeconstructing}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors disabled:opacity-50"
      >
        {visibleBooks.length > 0 &&
        visibleBooks.every((b) => selectedBookIdSet.has(b.bookId)) ? (
          <CheckSquare className="w-3 h-3 text-cyber" />
        ) : (
          <Square className="w-3 h-3 text-slate-400" />
        )}
        {selectedVisibleBooks.length > 0
          ? `已勾 ${selectedVisibleBooks.length}/${visibleBooks.length}`
          : '全选本页'}
      </button>

      {selectedVisibleBooks.length > 0 && (
        <button
          type="button"
          onClick={() => setSelectedBookIds([])}
          disabled={batchDeconstructing}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-slate-400 hover:text-slate-100 bg-panel border border-border transition-colors disabled:opacity-50"
        >
          清空勾选
        </button>
      )}

      <button
        type="button"
        onClick={() => void handleBatchDeconstruct()}
        disabled={batchDeconstructing || visibleBooks.length === 0}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-accent/15 hover:bg-accent/25 text-orange-200 border border-accent/40 transition-colors disabled:opacity-50"
      >
        {batchDeconstructing ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : (
          <Sparkles className="w-3 h-3" />
        )}
        {batchDeconstructing && batchProgress
          ? `批量拆书中 ${batchProgress.done}/${batchProgress.total}`
          : selectedVisibleBooks.length > 0
            ? `批量拆书已选 (${selectedVisibleBooks.length}本)`
            : '批量拆书前 10 本'}
      </button>
    </>
  );
}
