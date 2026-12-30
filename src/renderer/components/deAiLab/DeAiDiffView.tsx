import type { ReactElement } from 'react';
import { Loader2, Sparkles, Wand2 } from 'lucide-react';
import type { DeAiResult } from '@shared/types';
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
    <>
                <div className="space-y-3.5">
                  {!rewriteResult ? (
                    <div className="py-12 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-3">
                      <p className="text-xs text-slate-400">
                        现在只做了检测，还没有改写。点下面的按钮，改完会在这里逐段对比。
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleRewrite()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        立即一键去除 AI 味
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-slate-300">{describeRewrite(rewriteResult)}</p>

                        <button
                          type="button"
                          onClick={() => void handleAdoptRewritten()}
                          disabled={adoptBusy}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 shrink-0 disabled:opacity-50"
                        >
                          {adoptBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          {adoptLabel}
                        </button>
                      </div>

                      <DiffLines diff={rewriteResult.diff} />
                    </>
                  )}
                </div>
    </>
  );
}
