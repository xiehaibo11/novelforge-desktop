import type { ReactElement } from 'react';
import type { DeAiDiffLine } from '@shared/types';
import { foldSameLines } from './deAiLabFormat';

/** 逐段对照：删掉的红色，换上的绿色，没动的折成一行 */
export function DiffLines({ diff }: { readonly diff: readonly DeAiDiffLine[] }): ReactElement {
  return (
    <div className="rounded-xl border border-border bg-canvas overflow-hidden max-h-[370px] overflow-y-auto divide-y divide-border/40 font-sans text-xs leading-6">
      {foldSameLines(diff).map((line, idx) => {
        if (line.type === 'removed') {
          return (
            <div
              key={`diff-${idx}`}
              className="flex items-start gap-2.5 px-3.5 py-2 bg-rose-500/10 text-rose-200 border-l-2 border-rose-500"
            >
              <span className="font-mono font-bold text-rose-400 select-none shrink-0">-</span>
              <span className="whitespace-pre-wrap break-words line-through decoration-rose-400/50">{line.text}</span>
            </div>
          );
        }
        if (line.type === 'added') {
          return (
            <div
              key={`diff-${idx}`}
              className="flex items-start gap-2.5 px-3.5 py-2 bg-emerald-500/10 text-emerald-100 border-l-2 border-emerald-400"
            >
              <span className="font-mono font-bold text-emerald-400 select-none shrink-0">+</span>
              <span className="whitespace-pre-wrap break-words">{line.text}</span>
            </div>
          );
        }
        return (
          <div key={`diff-${idx}`} className="px-3.5 py-1.5 text-center text-slate-500 border-l-2 border-transparent">
            {line.text}
          </div>
        );
      })}
    </div>
  );
}
