import type { ReactElement } from 'react';
import type { DeAiDiffLine } from '@shared/types';
import { foldSameLines } from './deAiLabFormat';

/** 逐段对照：删掉的红底，换上的绿底，没动的折成一行。正文用普通字色，长段落才读得清 */
export function DiffLines({ diff }: { readonly diff: readonly DeAiDiffLine[] }): ReactElement {
  return (
    <div className="rounded-xl border border-border bg-canvas overflow-hidden max-h-[370px] overflow-y-auto divide-y divide-border/40 font-sans text-xs leading-6">
      {foldSameLines(diff).map((line, idx) => {
        if (line.type === 'removed') {
          return (
            <div key={`diff-${idx}`} className="flex items-start gap-2.5 px-3.5 py-2 bg-danger/10 text-slate-300 border-l-2 border-danger">
              <span className="font-mono font-bold text-danger select-none shrink-0">-</span>
              <span className="whitespace-pre-wrap break-words line-through decoration-danger/50">{line.text}</span>
            </div>
          );
        }
        if (line.type === 'added') {
          return (
            <div key={`diff-${idx}`} className="flex items-start gap-2.5 px-3.5 py-2 bg-success/10 text-slate-100 border-l-2 border-success">
              <span className="font-mono font-bold text-success select-none shrink-0">+</span>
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
