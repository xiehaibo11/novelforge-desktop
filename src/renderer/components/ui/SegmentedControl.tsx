import type { ReactElement, ReactNode } from 'react';
import { RadioGroup } from 'radix-ui';
import { cn, FOCUS_RING } from './cn';

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: ReactNode;
  /** 悬停提示 */
  readonly hint?: string;
  /** 只给这一项加的类名，比如选中时换一种颜色 */
  readonly className?: string;
}

export interface SegmentedControlProps<T extends string> {
  readonly value: T;
  readonly onValueChange: (value: T) => void;
  readonly options: readonly SegmentedOption<T>[];
  readonly 'aria-label': string;
  /** solid：选中是实底；soft：选中是浮起的白底 */
  readonly variant?: 'solid' | 'soft';
  readonly tone?: 'accent' | 'cyber';
  readonly size?: 'xs' | 'sm';
  readonly className?: string;
}

/** 几选一的分段按钮（不是标签页：不切换内容区）。方向键在选项间移动并选中 */
export function SegmentedControl<T extends string>({
  value,
  onValueChange,
  options,
  variant = 'solid',
  tone = 'accent',
  size = 'sm',
  className,
  ...rest
}: SegmentedControlProps<T>): ReactElement {
  const activeClass =
    variant === 'soft'
      ? tone === 'accent'
        ? 'data-[state=checked]:bg-surface data-[state=checked]:text-accent-ink data-[state=checked]:shadow-sm'
        : 'data-[state=checked]:bg-surface data-[state=checked]:text-cyber-ink data-[state=checked]:shadow-sm'
      : tone === 'accent'
        ? 'data-[state=checked]:bg-accent data-[state=checked]:text-white data-[state=checked]:shadow-sm'
        : 'data-[state=checked]:bg-cyber data-[state=checked]:text-white dark:data-[state=checked]:text-canvas data-[state=checked]:shadow-sm';
  return (
    <RadioGroup.Root
      value={value}
      // 取值只会来自 options，类型由调用处的 T 保证
      onValueChange={(next) => onValueChange(next as T)}
      orientation="horizontal"
      className={cn('inline-flex items-center rounded-xl bg-panel border border-border', size === 'xs' ? 'p-0.5' : 'p-1', className)}
      {...rest}
    >
      {options.map((opt) => (
        <RadioGroup.Item
          key={opt.value}
          value={opt.value}
          title={opt.hint}
          className={cn(
            'font-semibold text-slate-400 transition-colors data-[state=unchecked]:hover:text-slate-100',
            size === 'xs' ? 'px-2 py-1 text-[11px] rounded-md' : 'px-3 py-1 text-xs rounded-lg',
            activeClass,
            FOCUS_RING,
            opt.className,
          )}
        >
          {opt.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
