import type { ReactElement } from 'react';
import { ArrowRight, Loader2, Sparkles } from 'lucide-react';

export interface FusionCompanionFooterProps {
  readonly submitting: boolean;
  readonly submitProgress: string;
  readonly loading: boolean;
  readonly selectedCount: number;
  readonly confirmLabel: string;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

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
    <>
      {/* Footer CTA */}
      <div className="px-5 py-3.5 border-t border-border bg-surface flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="text-xs text-slate-400">
          {submitting && submitProgress ? (
            <span className="inline-flex items-center gap-1.5 text-accent font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {submitProgress}
            </span>
          ) : (
            <span>
              已选择：主书 +{' '}
              <strong className="font-mono tabular-nums text-accent">
                {selectedCount}
              </strong>{' '}
              本相近搭档（共{' '}
              <strong className="font-mono tabular-nums text-slate-100">
                {selectedCount + 1}
              </strong>{' '}
              本参与融书）
            </span>
          )}
        </div>
  
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-3.5 py-2 rounded-xl text-xs font-medium bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors disabled:opacity-45"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting || loading || selectedCount === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/25 transition-colors disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {submitting ? '正在拆书准备融书…' : confirmLabel}
            {!submitting && <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </>
  );
}
