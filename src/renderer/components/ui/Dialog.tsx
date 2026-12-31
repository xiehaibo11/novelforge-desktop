import { useEffect, useRef } from 'react';
import type { ReactElement, ReactNode, RefObject } from 'react';
import { X } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { cn } from './cn';
import { IconButton } from './IconButton';

/** 弹窗。打开时焦点进弹窗并锁在里面、页面不滚动，关闭后焦点回到原处 */
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

/** 右下角的提示条浮在弹窗之上，点它不算点了弹窗外面 */
export function isToastTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[data-toast-stack]') !== null;
}

function isHidden(el: Element): boolean {
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (getComputedStyle(node).display === 'none') return true;
  }
  return false;
}

/**
 * 弹窗所在的页签被隐藏时自动关掉弹窗。
 * 不关的话 Radix 还锁着 body 的 pointer-events，弹窗看不见，页面却点不动，只能按 Esc。
 * closeRef 指向一个隐藏的关闭按钮，点它走正常的 onOpenChange(false)。
 */
export function CloseWhenHidden({
  container,
  closeRef,
}: {
  readonly container: HTMLElement | null | undefined;
  readonly closeRef: RefObject<HTMLElement | null>;
}): null {
  useEffect(() => {
    if (!container) return;
    const check = (): void => {
      if (isHidden(container)) closeRef.current?.click();
    };
    check();
    // 页签切换只改祖先的 class / style，所以监听整个 body 的属性变化
    const observer = new MutationObserver(check);
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    return () => observer.disconnect();
  }, [container, closeRef]);
  return null;
}

const SIZE_CLASS = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-4xl' } as const;

export interface DialogContentProps {
  readonly title: ReactNode;
  readonly description?: ReactNode;
  /** 点遮罩是否关闭，默认关闭 */
  readonly closeOnOutside?: boolean;
  /** 正在保存或提交时锁住：Esc、点遮罩、关闭按钮都不生效 */
  readonly locked?: boolean;
  readonly size?: keyof typeof SIZE_CLASS;
  /** 弹窗挂到哪个节点下。隐藏着的页签里要传页签自己的根节点，否则弹窗会跑到页签外面 */
  readonly container?: HTMLElement | null;
  readonly className?: string;
  readonly children: ReactNode;
}

export function DialogContent({
  title,
  description,
  closeOnOutside = true,
  locked = false,
  size = 'md',
  container,
  className,
  children,
}: DialogContentProps): ReactElement {
  const hiddenCloseRef = useRef<HTMLButtonElement>(null);
  return (
    <DialogPrimitive.Portal container={container}>
      <DialogPrimitive.Overlay className="app-no-drag fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
      <DialogPrimitive.Content
        // 没有说明文字时显式告诉 Radix，不然它会在控制台报缺少描述
        {...(description ? {} : { 'aria-describedby': undefined })}
        onEscapeKeyDown={(event) => {
          if (locked) event.preventDefault();
        }}
        onInteractOutside={(event) => {
          if (locked || !closeOnOutside || isToastTarget(event.target)) event.preventDefault();
        }}
        className={cn(
          'app-no-drag fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] max-h-[calc(100vh-2rem)] overflow-y-auto',
          'rounded-2xl bg-surface border border-border shadow-2xl p-5 outline-none',
          SIZE_CLASS[size],
          className,
        )}
      >
        <DialogPrimitive.Close ref={hiddenCloseRef} className="hidden" />
        <CloseWhenHidden container={container} closeRef={hiddenCloseRef} />
        <div className="flex items-start justify-between gap-3 pb-3.5">
          <div className="min-w-0 space-y-1">
            <DialogPrimitive.Title className="text-sm font-semibold text-slate-100">{title}</DialogPrimitive.Title>
            {description && (
              <DialogPrimitive.Description className="text-xs text-slate-400 leading-relaxed">
                {description}
              </DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close asChild>
            <IconButton aria-label="关闭" disabled={locked}>
              <X className="w-4 h-4" />
            </IconButton>
          </DialogPrimitive.Close>
        </div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export interface DialogFooterProps {
  readonly className?: string;
  readonly children: ReactNode;
}

export function DialogFooter({ className, children }: DialogFooterProps): ReactElement {
  return <div className={cn('flex flex-wrap items-center justify-end gap-2 pt-4', className)}>{children}</div>;
}
