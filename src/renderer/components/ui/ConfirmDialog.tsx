import { useRef } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { AlertDialog } from 'radix-ui';
import { Button } from './Button';
import { CloseWhenHidden } from './Dialog';
import { Spinner } from './Spinner';

export interface ConfirmDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: ReactNode;
  readonly description?: ReactNode;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  /** danger 用于删除这类收不回来的操作 */
  readonly tone?: 'primary' | 'danger';
  /** 正在执行：确认按钮转圈，弹窗关不掉 */
  readonly busy?: boolean;
  /** 只负责通知；做完后由调用方把 open 设回 false */
  readonly onConfirm: () => void;
  readonly container?: HTMLElement | null;
}

/** 二次确认。点遮罩不会关，免得手滑；焦点默认落在「取消」上 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = '确定',
  cancelLabel = '取消',
  tone = 'primary',
  busy = false,
  onConfirm,
  container,
}: ConfirmDialogProps): ReactElement {
  const hiddenCancelRef = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal container={container}>
        <AlertDialog.Overlay className="app-no-drag fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
        <AlertDialog.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          onEscapeKeyDown={(event) => {
            if (busy) event.preventDefault();
          }}
          className="app-no-drag fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] max-w-md rounded-2xl bg-surface border border-border shadow-2xl p-5 space-y-2 outline-none"
        >
          <AlertDialog.Cancel ref={hiddenCancelRef} className="hidden" />
          <CloseWhenHidden container={container} closeRef={hiddenCancelRef} />
          <AlertDialog.Title className="text-sm font-semibold text-slate-100">{title}</AlertDialog.Title>
          {description && (
            <AlertDialog.Description className="text-xs text-slate-400 leading-relaxed">{description}</AlertDialog.Description>
          )}
          <div className="flex items-center justify-end gap-2 pt-3">
            <AlertDialog.Cancel asChild>
              <Button disabled={busy}>{cancelLabel}</Button>
            </AlertDialog.Cancel>
            <Button variant={tone === 'danger' ? 'danger' : 'primary'} disabled={busy} onClick={onConfirm}>
              {busy && <Spinner />}
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
