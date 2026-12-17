import type { ReactElement } from 'react';
import { AlertTriangle, Download, FileText, Loader2, Save } from 'lucide-react';
import { LARGE_TEXT_THRESHOLD } from './deAiLabFormat';
import type { DeAiDraftActions } from './useDeAiDraftActions';

export interface DeAiEditorPaneProps {
  readonly editorText: string;
  readonly onEditorTextChange: (text: string) => void;
  readonly charCount: number;
  readonly sentenceEstimate: number;
  readonly mode: 'local' | 'llm';
  readonly hasLlmConfigured: boolean;
  readonly syncingDraft: boolean;
  readonly exporting: boolean;
  readonly handleSyncToDraft: DeAiDraftActions['handleSyncToDraft'];
  readonly handleExportText: DeAiDraftActions['handleExportText'];
}

export function DeAiEditorPane({
  editorText,
  onEditorTextChange,
  charCount,
  sentenceEstimate,
  mode,
  hasLlmConfigured,
  syncingDraft,
  exporting,
  handleSyncToDraft,
  handleExportText,
}: DeAiEditorPaneProps): ReactElement {
  return (
    <>
        {/* Left Pane: Novel Editor */}
        <section className="xl:col-span-5 bg-surface border border-border rounded-2xl flex flex-col overflow-hidden min-h-[580px]">
          <div className="px-4 py-3 border-b border-border/80 flex items-center justify-between gap-2 bg-panel/40">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-cyber" />
              <span className="text-xs font-semibold text-slate-200">待检测 / 润色正文</span>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-400">
              <span>{charCount.toLocaleString()} 字</span>
              <span>约 {sentenceEstimate} 句</span>
            </div>
          </div>

          {charCount > LARGE_TEXT_THRESHOLD && (
            <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/25 flex items-center gap-2 text-xs text-amber-300">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>当前正文超过 10,000 字，建议按单章分段处理以获得最佳精修质量。</span>
            </div>
          )}

          <textarea
            value={editorText}
            onChange={(e) => onEditorTextChange(e.target.value)}
            placeholder="在此粘贴或撰写需要检测与去除 AI 味的小说正文…"
            className="flex-1 w-full p-4 bg-canvas/50 text-sm leading-7 text-slate-100 placeholder:text-slate-500 focus:outline-none resize-none font-sans"
          />

          <div className="px-4 py-3 border-t border-border/80 bg-panel/40 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              {mode === 'llm' && !hasLlmConfigured
                ? '未配置 LLM 密钥，将自动使用本地规则引擎'
                : '默认预载高 AI 味示例草稿，可直接一键体验'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSyncToDraft()}
                disabled={syncingDraft}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
              >
                {syncingDraft ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5 text-accent" />
                )}
                同步到项目草稿
              </button>
              <button
                type="button"
                onClick={() => void handleExportText(editorText, '正文')}
                disabled={exporting || !editorText.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-cyber" />
                导出正文
              </button>
            </div>
          </div>
        </section>
    </>
  );
}
