import type { ReactElement } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { Button } from '@renderer/components/ui/Button';
import { IconButton } from '@renderer/components/ui/IconButton';
import type { ToastItem } from './appTypes';

export interface ToastStackProps {
  readonly toasts: ToastItem[];
  readonly dismissToast: (id: number) => void;
}

export function ToastStack({ toasts, dismissToast }: ToastStackProps): ReactElement {
  return (
    <div
      // z-[70]：要压在弹窗（z-50）之上；data-toast-stack 让弹窗知道点提示条不算点了外面
      className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      data-toast-stack
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const borderTone =
          toast.level === 'success' ? 'border-success/45' : toast.level === 'error' ? 'border-danger/45' : 'border-cyber/45';
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-toast-in px-3.5 py-3 rounded-xl border shadow-lg backdrop-blur bg-surface/95 flex items-center gap-2.5 text-xs text-slate-100 ${borderTone}`}
          >
            {toast.level === 'success' && <CheckCircle2 className="w-4 h-4 text-success shrink-0" />}
            {toast.level === 'error' && <AlertCircle className="w-4 h-4 text-danger shrink-0" />}
            {toast.level === 'info' && <Info className="w-4 h-4 text-cyber shrink-0" />}

            <span className="flex-1 leading-relaxed break-words">{toast.message}</span>

            {toast.action && (
              <Button
                variant="tinted"
                tone="accent"
                size="xs"
                onClick={() => {
                  toast.action?.onClick();
                  dismissToast(toast.id);
                }}
                className="shrink-0"
              >
                {toast.action.label}
              </Button>
            )}

            <IconButton aria-label="关闭通知" size="sm" onClick={() => dismissToast(toast.id)} className="shrink-0">
              <X className="w-3.5 h-3.5" />
            </IconButton>
          </div>
        );
      })}
    </div>
  );
}
