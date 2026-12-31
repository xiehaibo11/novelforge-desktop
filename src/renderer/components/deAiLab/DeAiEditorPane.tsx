import type { ReactElement } from 'react';
import { AlertTriangle, Download, FileText, Save } from 'lucide-react';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { Textarea } from '../ui/Textarea';
import { LARGE_TEXT_THRESHOLD } from './deAiLabFormat';
import type { DeAiDraftActions } from './useDeAiDraftActions';

export interface DeAiEditorPaneProps {
  readonly editorText: string;
  readonly onEditorTextChange: (text: string) => void;
  readonly charCount: number;
  readonly sentenceEstimate: number;
  readonly hasLlmConfigured: boolean;
  readonly syncingDraft: boolean;
  readonly exporting: boolean;
  readonly handleSyncToDraft: DeAiDraftActions['handleSyncToDraft'];
  readonly handleExportText: DeAiDraftActions['handleExportText'];
}

/** 左栏：待检测的正文 */
export function DeAiEditorPane({
  editorText,
  onEditorTextChange,
  charCount,
  sentenceEstimate,
  hasLlmConfigured,
  syncingDraft,
  exporting,
  handleSyncToDraft,
  handleExportText,
}: DeAiEditorPaneProps): ReactElement {
  return (
    <section className="xl:col-span-5 bg-surface border border-border rounded-2xl flex flex-col overflow-hidden min-h-[580px]">
      <div className="px-4 py-3 border-b border-border/80 flex items-center justify-between gap-2 bg-panel/40">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-cyber-ink" />
          <span className="text-xs font-semibold text-slate-200">待检测 / 润色正文</span>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-400">
          <span>{charCount.toLocaleString()} 字</span>
          <span>约 {sentenceEstimate} 句</span>
        </div>
      </div>

      {charCount > LARGE_TEXT_THRESHOLD && (
        <div className="px-4 py-2 bg-warning/10 border-b border-warning/25 flex items-center gap-2 text-xs text-warning">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>当前正文超过 10,000 字，建议按单章分段处理以获得最佳精修质量。</span>
        </div>
      )}

      <Textarea
        aria-label="待检测 / 润色正文"
        value={editorText}
        onChange={(e) => onEditorTextChange(e.target.value)}
        placeholder="在此粘贴或撰写需要检测与去除 AI 味的小说正文…"
        className="flex-1 p-4 border-0 rounded-none bg-canvas/50 leading-7 resize-none font-sans focus-visible:ring-inset"
      />

      <div className="px-4 py-3 border-t border-border/80 bg-panel/40 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-500">
          {hasLlmConfigured ? '检测和改写都由 AI 完成，一章约 1 分钟' : '还没连接大模型，请先到「设置」里连接'}
        </span>
        <div className="flex items-center gap-2">
          <Button onClick={() => void handleSyncToDraft()} disabled={syncingDraft}>
            {syncingDraft ? <Spinner /> : <Save className="w-3.5 h-3.5 text-accent-ink" />}
            同步到项目草稿
          </Button>
          <Button onClick={() => void handleExportText(editorText, '正文')} disabled={exporting || !editorText.trim()}>
            <Download className="w-3.5 h-3.5 text-cyber-ink" />
            导出正文
          </Button>
        </div>
      </div>
    </section>
  );
}
