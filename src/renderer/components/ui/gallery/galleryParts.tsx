import type { ReactElement, ReactNode } from 'react';
import { cn, FOCUS_RING } from '../cn';

// 截图时没法让多个控件同时拿到焦点，这里把焦点环的类去掉 focus-visible: 前缀直接画出来。
// Tailwind 要在源码里见到完整类名才会生成：ring-2 ring-cyber/70 ring-offset-1 ring-offset-surface
export const FORCED_RING = FOCUS_RING.split('focus-visible:').join('');

export interface SectionProps {
  readonly title: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function Section({ title, className, children }: SectionProps): ReactElement {
  return (
    <section className={cn('bg-surface border border-border rounded-2xl p-4 space-y-2.5', className)}>
      <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
      {children}
    </section>
  );
}

export interface RowProps {
  readonly label: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function Row({ label, className, children }: RowProps): ReactElement {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <span className="w-24 shrink-0 text-[11px] text-slate-400">{label}</span>
      {children}
    </div>
  );
}
