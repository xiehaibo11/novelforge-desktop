import type { ComponentProps, ReactElement } from 'react';
import { cn, FOCUS_RING } from './cn';

export interface IconButtonProps extends Omit<ComponentProps<'button'>, 'aria-label'> {
  /** 只有图标的按钮必须说明用途，读屏软件和悬停提示都用它 */
  readonly 'aria-label': string;
  readonly tone?: 'neutral' | 'danger';
  readonly size?: 'sm' | 'md';
}

export function IconButton({
  tone = 'neutral',
  size = 'md',
  className,
  type = 'button',
  title,
  ...rest
}: IconButtonProps): ReactElement {
  return (
    <button
      type={type}
      title={title ?? rest['aria-label']}
      className={cn(
        'inline-flex items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-600/25 disabled:opacity-50',
        tone === 'danger' ? 'hover:text-danger' : 'hover:text-slate-100',
        size === 'sm' ? 'p-1' : 'p-1.5',
        FOCUS_RING,
        className,
      )}
      {...rest}
    />
  );
}
