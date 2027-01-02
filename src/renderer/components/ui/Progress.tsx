import type { ReactElement } from 'react';
import { cn } from './cn';

const BAR_TONE = {
  accent: 'bg-accent',
  cyber: 'bg-cyber',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
} as const;

export interface ProgressProps {
  /** 0–100，超出会被夹住 */
  readonly value: number;
  /** 读屏软件念的名字 */
  readonly label: string;
  readonly tone?: keyof typeof BAR_TONE;
  readonly className?: string;
}

export function Progress({ value, label, tone = 'cyber', className }: ProgressProps): ReactElement {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn('h-1.5 rounded-full bg-canvas overflow-hidden', className)}
    >
      <div
        className={cn('h-full w-full origin-left rounded-full motion-safe:transition-transform duration-200', BAR_TONE[tone])}
        style={{ transform: `scaleX(${pct / 100})` }}
      />
    </div>
  );
}
