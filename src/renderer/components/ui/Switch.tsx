import type { ComponentProps, ReactElement } from 'react';
import { Switch as SwitchPrimitive } from 'radix-ui';
import { cn, FOCUS_RING } from './cn';

export interface SwitchProps extends Omit<ComponentProps<typeof SwitchPrimitive.Root>, 'onCheckedChange'> {
  readonly onCheckedChange: (checked: boolean) => void;
  readonly tone?: 'accent' | 'cyber';
  readonly size?: 'sm' | 'md';
}

/** 开关。放在 label 里时点文字也会切换；键盘用空格切换 */
export function Switch({ tone = 'accent', size = 'md', className, ...rest }: SwitchProps): ReactElement {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'inline-flex items-center shrink-0 rounded-full px-0.5 transition-colors bg-slate-600 disabled:opacity-50',
        tone === 'accent' ? 'data-[state=checked]:bg-accent' : 'data-[state=checked]:bg-cyber',
        size === 'sm' ? 'w-7 h-4' : 'w-10 h-5',
        FOCUS_RING,
        className,
      )}
      {...rest}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'block rounded-full bg-canvas transition-transform',
          size === 'sm' ? 'w-3 h-3 data-[state=checked]:translate-x-3' : 'w-4 h-4 data-[state=checked]:translate-x-5',
        )}
      />
    </SwitchPrimitive.Root>
  );
}
