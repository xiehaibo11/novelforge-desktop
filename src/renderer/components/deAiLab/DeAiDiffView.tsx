import type { ReactElement } from 'react';
import { Loader2, Sparkles, Wand2 } from 'lucide-react';
import type { DeAiResult } from '@shared/types';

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
                        当前仅执行了检测，尚未生成改写 Diff 对照。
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
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs text-slate-400">应用规则：</span>
                          {rewriteResult.appliedRules.map((rule) => (
                            <span
                              key={rule}
                              className="px-2 py-0.5 rounded-md text-[11px] bg-cyber/15 text-cyber border border-cyber/30"
                            >
                              {rule}
                            </span>
                          ))}
                        </div>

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

                      <div className="rounded-xl border border-border bg-canvas overflow-hidden max-h-[370px] overflow-y-auto divide-y divide-border/40 font-sans text-xs leading-6">
                        {rewriteResult.diff.map((line, idx) => {
                          if (line.type === 'removed') {
                            return (
                              <div
                                key={`diff-${idx}`}
                                className="flex items-start gap-2.5 px-3.5 py-2 bg-rose-500/10 text-rose-200 border-l-2 border-rose-500"
                              >
                                <span className="font-mono font-bold text-rose-400 select-none shrink-0">
                                  -
                                </span>
                                <span className="whitespace-pre-wrap break-words line-through decoration-rose-400/50">
                                  {line.text}
                                </span>
                              </div>
                            );
                          }
                          if (line.type === 'added') {
                            return (
                              <div
                                key={`diff-${idx}`}
                                className="flex items-start gap-2.5 px-3.5 py-2 bg-emerald-500/10 text-emerald-100 border-l-2 border-emerald-400"
                              >
                                <span className="font-mono font-bold text-emerald-400 select-none shrink-0">
                                  +
                                </span>
                                <span className="whitespace-pre-wrap break-words">{line.text}</span>
                              </div>
                            );
                          }
                          return (
                            <div
                              key={`diff-${idx}`}
                              className="flex items-start gap-2.5 px-3.5 py-2 text-slate-400 border-l-2 border-transparent"
                            >
                              <span className="font-mono text-slate-600 select-none shrink-0">
                                &nbsp;
                              </span>
                              <span className="whitespace-pre-wrap break-words">{line.text}</span>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
    </>
  );
}
