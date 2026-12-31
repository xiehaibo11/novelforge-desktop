import type { ComponentProps, ReactElement } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { cn } from './cn';

/** 下拉菜单。方向键选择、回车确认、Esc 关闭，关闭后焦点回到触发按钮 */
export const DropdownMenu = MenuPrimitive.Root;
export const DropdownMenuTrigger = MenuPrimitive.Trigger;
export const DropdownMenuGroup = MenuPrimitive.Group;

export type DropdownMenuContentProps = ComponentProps<typeof MenuPrimitive.Content> & {
  /** 菜单挂到哪个节点下，见 PopoverContent 的同名属性 */
  readonly container?: HTMLElement | null;
};

export function DropdownMenuContent({
  className,
  align = 'end',
  sideOffset = 6,
  container,
  ...rest
}: DropdownMenuContentProps): ReactElement {
  return (
    <MenuPrimitive.Portal container={container}>
      <MenuPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(
          'app-no-drag z-50 min-w-[180px] rounded-xl bg-surface border border-border shadow-xl p-1.5 text-xs text-slate-200 outline-none',
          className,
        )}
        {...rest}
      />
    </MenuPrimitive.Portal>
  );
}

export type DropdownMenuItemProps = ComponentProps<typeof MenuPrimitive.Item> & {
  readonly tone?: 'neutral' | 'danger';
};

export function DropdownMenuItem({ className, tone = 'neutral', ...rest }: DropdownMenuItemProps): ReactElement {
  return (
    <MenuPrimitive.Item
      // 高亮用灰底：accent 是品牌橙，不能拿来当悬停底色
      className={cn(
        'flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-default select-none outline-none data-[highlighted]:bg-panel data-[disabled]:opacity-50',
        tone === 'danger' ? 'text-danger' : 'data-[highlighted]:text-slate-100',
        className,
      )}
      {...rest}
    />
  );
}

export function DropdownMenuLabel({ className, ...rest }: ComponentProps<typeof MenuPrimitive.Label>): ReactElement {
  return <MenuPrimitive.Label className={cn('px-2.5 py-1 text-[11px] font-medium text-slate-400', className)} {...rest} />;
}

export function DropdownMenuSeparator({ className, ...rest }: ComponentProps<typeof MenuPrimitive.Separator>): ReactElement {
  return <MenuPrimitive.Separator className={cn('my-1 h-px bg-border', className)} {...rest} />;
}
