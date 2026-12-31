import type { ComponentProps, ReactElement } from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { cn } from './cn';

/** 点击后弹出的浮层。点外面或按 Esc 关闭，关闭后焦点回到触发按钮 */
export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverClose = PopoverPrimitive.Close;

export type PopoverContentProps = ComponentProps<typeof PopoverPrimitive.Content> & {
  /** 浮层挂到哪个节点下。隐藏着的页签里要传页签自己的根节点，否则浮层会跑到页签外面 */
  readonly container?: HTMLElement | null;
};

export function PopoverContent({ className, align = 'end', sideOffset = 6, container, ...rest }: PopoverContentProps): ReactElement {
  return (
    <PopoverPrimitive.Portal container={container}>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        // app-no-drag：浮层盖在标题栏拖拽区上时仍然要能点
        className={cn(
          'app-no-drag z-50 rounded-xl bg-surface border border-border shadow-xl p-3 text-xs text-slate-200 outline-none',
          className,
        )}
        {...rest}
      />
    </PopoverPrimitive.Portal>
  );
}
