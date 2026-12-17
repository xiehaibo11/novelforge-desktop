import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Check, Copy, Download, Loader2, Save, Wand2 } from 'lucide-react';
import type { DeAiResult } from '@shared/types';

export interface DeAiRewrittenViewProps {
  readonly rewriteResult: DeAiResult | null;
  readonly editableRewritten: string;
  readonly setEditableRewritten: Dispatch<SetStateAction<string>>;
  readonly copiedRewritten: boolean;
  readonly exporting: boolean;
  readonly adoptBusy: boolean;
  readonly adoptLabel: string;
  readonly handleRewrite: () => Promise<void>;
  readonly handleCopyRewritten: () => Promise<void>;
  readonly handleAdoptRewritten: () => Promise<void>;
  readonly handleExportText: (content: string, suffix: string) => Promise<void>;
}

export function DeAiRewrittenView({
  rewriteResult,
  editableRewritten,
  setEditableRewritten,
  copiedRewritten,
  exporting,
  adoptBusy,
  adoptLabel,
  handleRewrite,
  handleCopyRewritten,
  handleAdoptRewritten,
  handleExportText,
}: DeAiRewrittenViewProps): ReactElement {
  return (
    <>
                <div className="space-y-3">
                  {!rewriteResult ? (
                    <div className="py-12 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-3">
                      <p className="text-xs text-slate-400">
                        点击上方「一键去除 AI 味」后，润色正文将展示在此处。
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleRewrite()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        开始去 AI 味润色
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-mono tabular-nums text-slate-400">
                          润色稿字数：{editableRewritten.length} 字（可先微调，再采用或导出）
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopyRewritten()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border"
                          >
                            {copiedRewritten ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            复制到剪贴板
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleAdoptRewritten()}
                            disabled={adoptBusy}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyber/20 hover:bg-cyber/30 text-cyber border border-cyber/45 disabled:opacity-50"
                          >
                            {adoptBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                            {adoptLabel}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleExportText(editableRewritten, '去AI味润色稿')}
                            disabled={exporting}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-accent/90 hover:bg-accent text-white"
                          >
                            <Download className="w-3.5 h-3.5" />
                            导出润色稿
                          </button>
                        </div>
                      </div>

                      <textarea
                        value={editableRewritten}
                        onChange={(e) => setEditableRewritten(e.target.value)}
                        rows={13}
                        className="w-full p-4 rounded-xl bg-canvas border border-border text-sm leading-7 text-slate-100 focus:outline-none focus:border-cyber/60 resize-y"
                      />
                    </>
                  )}
                </div>
    </>
  );
}
