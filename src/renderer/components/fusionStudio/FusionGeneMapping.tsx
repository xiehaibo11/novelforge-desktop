import type { ReactElement } from 'react';
import type { FusionSelectionState } from './useFusionSelection';
import type { DeconstructedBook } from '@shared/types';
import { cn } from '../ui/cn';
import { inputVariants } from '../ui/Input';

export interface FusionGeneMappingProps {
  readonly deconstructedBooks: DeconstructedBook[];
  readonly selection: FusionSelectionState;
}

export function FusionGeneMapping({ deconstructedBooks, selection }: FusionGeneMappingProps): ReactElement {
  const { selectedIds, elementMapping, setElementMapping } = selection;
  return (
    <>
      {/* Per-dimension source gene mapping when >= 2 books selected */}
      {selectedIds.length >= 2 && (
        <div className="pt-2.5 border-t border-border/70 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {(
            [
              { key: 'worldSourceId', label: '世界观优先取自' },
              { key: 'goldenFingerSourceId', label: '金手指优先取自' },
              { key: 'pacingSourceId', label: '节奏爽点优先取自' },
              { key: 'comedySourceId', label: '人设玩梗优先取自' },
            ] as const
          ).map((slot) => {
            const selectedPool = deconstructedBooks.filter((b) => selectedIds.includes(b.id));
            return (
              <label key={slot.key} className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="shrink-0">{slot.label}</span>
                <select
                  value={elementMapping[slot.key] ?? ''}
                  onChange={(e) =>
                    setElementMapping((prev) => ({
                      ...prev,
                      [slot.key]: e.target.value || undefined,
                    }))
                  }
                  className={cn(inputVariants({ size: 'xs' }), 'flex-1 min-w-0 px-2 bg-surface text-xs')}
                >
                  <option value="">自动均衡轮转</option>
                  {selectedPool.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      )}
    </>
  );
}
