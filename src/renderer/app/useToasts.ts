import { useCallback, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { AppNotify, ToastAction, ToastItem, ToastLevel } from './appTypes';

export interface ToastsController {
  readonly toasts: ToastItem[];
  readonly dismissToast: (id: number) => void;
  readonly notify: AppNotify;
}

export function useToasts(isMountedRef: RefObject<boolean>): ToastsController {
  const toastSeqRef = useRef<number>(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: number): void => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, level: ToastLevel = 'info', action?: ToastAction): void => {
      const id = toastSeqRef.current + 1;
      toastSeqRef.current = id;
      setToasts((prev) => [...prev.slice(-3), { id, message, level, action }]);
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }
      }, 4200);
    },
    []
  );

  return { toasts, dismissToast, notify };
}
