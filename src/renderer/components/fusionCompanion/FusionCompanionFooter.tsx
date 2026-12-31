import type { ReactElement } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Button } from '../ui/Button';
import { DialogFooter } from '../ui/Dialog';
import { Spinner } from '../ui/Spinner';

export interface FusionCompanionFooterProps {
  readonly submitting: boolean;
  readonly submitProgress: string;
  readonly loading: boolean;
  readonly selectedCount: number;
  readonly confirmLabel: string;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

/** 底部：已选数量或拆书进度，加「取消」和确认按钮 */
export function FusionCompanionFooter({
  submitting,
  submitProgress,
  loading,
  selectedCount,
  confirmLabel,
  onClose,
  onConfirm,
}: FusionCompanionFooterProps): ReactElement {
  return (
    <DialogFooter className="justify-between gap-3 pt-3.5 shrink-0">
      <div className="text-xs text-slate-400">
        {submitting && submitProgress ? (
          <span className="inline-flex items-center gap-1.5 text-accent-ink font-medium">
            <Spinner />
            {submitProgress}
          </span>
        ) : (
          <span>
            已选择：主书 +{' '}
            <strong className="font-mono tabular-nums text-accent-ink">{selectedCount}</strong> 本相近搭档（共{' '}
            <strong className="font-mono tabular-nums text-slate-100">{selectedCount + 1}</strong> 本参与融书）
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button size="md" onClick={onClose} disabled={submitting}>
          取消
        </Button>
        <Button
          variant="primary"
          size="md"
          onClick={onConfirm}
          disabled={submitting || loading || selectedCount === 0}
          className="px-4"
        >
          {submitting ? <Spinner /> : <Sparkles className="w-3.5 h-3.5" />}
          {submitting ? '正在拆书准备融书…' : confirmLabel}
          {!submitting && <ArrowRight className="w-3.5 h-3.5" />}
        </Button>
      </div>
    </DialogFooter>
  );
}
