import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Check, Copy, Download, Save, Wand2 } from 'lucide-react';
import type { DeAiResult } from '@shared/types';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { Textarea } from '../ui/Textarea';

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
    <div className="space-y-3">
      {!rewriteResult ? (
        <div className="py-12 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-3">
          <p className="text-xs text-slate-400">点击上方「一键去除 AI 味」后，润色正文将展示在此处。</p>
          <Button variant="primary" size="md" onClick={() => void handleRewrite()} className="px-4">
            <Wand2 className="w-3.5 h-3.5" />
            开始去 AI 味润色
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono tabular-nums text-slate-400">
              润色稿字数：{editableRewritten.length} 字（可先微调，再采用或导出）
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => void handleCopyRewritten()}>
                {copiedRewritten ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                复制到剪贴板
              </Button>
              <Button variant="tinted" onClick={() => void handleAdoptRewritten()} disabled={adoptBusy}>
                {adoptBusy ? <Spinner /> : <Save className="w-3.5 h-3.5" />}
                {adoptLabel}
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleExportText(editableRewritten, '去AI味润色稿')}
                disabled={exporting}
                className="font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                导出润色稿
              </Button>
            </div>
          </div>

          <Textarea
            aria-label="润色后正文"
            value={editableRewritten}
            onChange={(e) => setEditableRewritten(e.target.value)}
            rows={13}
            className="p-4 bg-canvas leading-7 resize-y"
          />
        </>
      )}
    </div>
  );
}
