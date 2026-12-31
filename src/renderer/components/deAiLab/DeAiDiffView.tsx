import type { ReactElement } from 'react';
import { Sparkles, Wand2 } from 'lucide-react';
import type { DeAiResult } from '@shared/types';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { describeRewrite } from './deAiLabFormat';
import { DiffLines } from './DiffLines';

export interface DeAiDiffViewProps {
  readonly rewriteResult: DeAiResult | null;
  readonly handleRewrite: () => Promise<void>;
  readonly handleAdoptRewritten: () => Promise<void>;
  readonly adoptBusy: boolean;
  readonly adoptLabel: string;
}

export function DeAiDiffView({
  rewriteResult,
  handleRewrite,
  handleAdoptRewritten,
  adoptBusy,
  adoptLabel,
}: DeAiDiffViewProps): ReactElement {
  return (
    <div className="space-y-3.5">
      {!rewriteResult ? (
        <div className="py-12 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-3">
          <p className="text-xs text-slate-400">现在只做了检测，还没有改写。点下面的按钮，改完会在这里逐段对比。</p>
          <Button variant="primary" size="md" onClick={() => void handleRewrite()} className="px-4">
            <Wand2 className="w-3.5 h-3.5" />
            立即一键去除 AI 味
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-300">{describeRewrite(rewriteResult)}</p>

            <Button
              variant="tinted"
              tone="success"
              onClick={() => void handleAdoptRewritten()}
              disabled={adoptBusy}
              className="px-3.5 shrink-0"
            >
              {adoptBusy ? <Spinner /> : <Sparkles className="w-3.5 h-3.5" />}
              {adoptLabel}
            </Button>
          </div>

          <DiffLines diff={rewriteResult.diff} />
        </>
      )}
    </div>
  );
}
