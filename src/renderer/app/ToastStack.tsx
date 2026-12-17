import type { ReactElement } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastItem } from './appTypes';

export interface ToastStackProps {
  readonly toasts: ToastItem[];
  readonly dismissToast: (id: number) => void;
}

export function ToastStack({ toasts, dismissToast }: ToastStackProps): ReactElement {
  return (
      <div
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const styleClass =
            toast.level === 'success'
              ? 'bg-surface/95 border-emerald-500/45 text-emerald-100'
              : toast.level === 'error'
                ? 'bg-surface/95 border-rose-500/45 text-rose-100'
                : 'bg-surface/95 border-cyber/45 text-slate-100';

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto animate-toast-in px-3.5 py-3 rounded-xl border shadow-lg backdrop-blur flex items-center gap-2.5 text-xs ${styleClass}`}
            >
              {toast.level === 'success' && (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              {toast.level === 'error' && (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              {toast.level === 'info' && <Info className="w-4 h-4 text-cyber shrink-0" />}

              <span className="flex-1 leading-relaxed break-words">{toast.message}</span>

              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick();
                    dismissToast(toast.id);
                  }}
                  className="px-2 py-1 rounded-md bg-accent/20 hover:bg-accent/30 text-orange-200 font-semibold shrink-0 transition-colors"
                >
                  {toast.action.label}
                </button>
              )}

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="关闭通知"
                className="p-0.5 text-slate-400 hover:text-slate-100 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
  );
}
