import type { ReactElement } from 'react';
import type { FanqieBook } from '@shared/types';
import { CheckSquare, Sparkles, Square } from 'lucide-react';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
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
      <Button variant="secondary" size="xs" onClick={handleToggleSelectAllVisible} disabled={visibleBooks.length === 0 || batchDeconstructing}>
        {visibleBooks.length > 0 && visibleBooks.every((b) => selectedBookIdSet.has(b.bookId)) ? (
          <CheckSquare className="w-3 h-3 text-cyber" />
        ) : (
          <Square className="w-3 h-3 text-slate-400" />
        )}
        {selectedVisibleBooks.length > 0 ? `已勾 ${selectedVisibleBooks.length}/${visibleBooks.length}` : '全选本页'}
      </Button>

      {selectedVisibleBooks.length > 0 && (
        <Button variant="ghost" size="xs" onClick={() => setSelectedBookIds([])} disabled={batchDeconstructing} className="bg-panel border border-border">
          清空勾选
        </Button>
      )}

      <Button variant="tinted" tone="accent" size="xs" onClick={() => void handleBatchDeconstruct()} disabled={batchDeconstructing || visibleBooks.length === 0}>
        {batchDeconstructing ? <Spinner className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
        {batchDeconstructing && batchProgress
          ? `批量拆书中 ${batchProgress.done}/${batchProgress.total}`
          : selectedVisibleBooks.length > 0
            ? `批量拆书已选 (${selectedVisibleBooks.length}本)`
            : '批量拆书前 10 本'}
      </Button>
    </>
  );
}
