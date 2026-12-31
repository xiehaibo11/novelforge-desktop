import type { ReactElement, ReactNode } from 'react';
import { Tooltip as TooltipPrimitive } from 'radix-ui';
import { cn } from './cn';

export interface TooltipProps {
  readonly content: ReactNode;
  readonly side?: 'top' | 'right' | 'bottom' | 'left';
  /** 固定显示或隐藏；不给就按悬停和聚焦自动出现 */
  readonly open?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}

/**
 * 悬停或键盘聚焦时出现的说明。
 * 外面包一层 span 来接鼠标：禁用的按钮自己收不到鼠标事件，直接挂在按钮上提示就不出来。
 */
export function Tooltip({ content, side = 'top', open, className, children }: TooltipProps): ReactElement {
  return (
    <TooltipPrimitive.Provider delayDuration={300}>
      <TooltipPrimitive.Root open={open}>
        <TooltipPrimitive.Trigger asChild>
          <span className="inline-flex [&>:disabled]:pointer-events-none">{children}</span>
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side={side}
            sideOffset={6}
            className={cn(
              'app-no-drag z-[60] max-w-xs px-2.5 py-1.5 rounded-lg bg-slate-100 text-canvas text-[11px] leading-relaxed shadow-lg',
              className,
            )}
          >
            {content}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
