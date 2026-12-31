import type { ComponentProps, ReactElement } from 'react';
import { cn, FOCUS_RING } from './cn';

const SIZE_CLASS = {
  xs: 'px-1.5 py-0.5 text-[10px] rounded-md',
  sm: 'px-2 py-0.5 text-[11px] rounded-md',
  md: 'px-2.5 py-1 text-[11px] rounded-lg',
  lg: 'px-3.5 py-2 text-xs rounded-xl',
} as const;

const SELECTED_CLASS = {
  accent: 'bg-accent/15 text-accent-ink border-accent/50 font-semibold',
  cyber: 'bg-cyber/15 text-cyber-ink border-cyber/50 font-semibold',
} as const;

export interface ToggleChipProps extends ComponentProps<'button'> {
  readonly selected: boolean;
  readonly tone?: keyof typeof SELECTED_CLASS;
  readonly size?: keyof typeof SIZE_CLASS;
}

/** 可选中的小标签：预设、筛选项这类「点一下选中」的按钮。选中状态会告诉读屏软件 */
export function ToggleChip({
  selected,
  tone = 'cyber',
  size = 'md',
  className,
  type = 'button',
  ...rest
}: ToggleChipProps): ReactElement {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        'inline-flex items-center gap-1.5 border transition-colors disabled:opacity-50',
        SIZE_CLASS[size],
        selected ? SELECTED_CLASS[tone] : 'bg-panel text-slate-300 border-border font-medium hover:border-slate-500',
        FOCUS_RING,
        className,
      )}
      {...rest}
    />
  );
}
