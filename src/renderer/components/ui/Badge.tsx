import type { ComponentProps, ReactElement } from 'react';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { cn } from './cn';

export const badgeVariants = cva('inline-flex items-center gap-1 border font-medium shrink-0', {
  variants: {
    tone: {
      neutral: 'bg-surface text-slate-300 border-border',
      accent: 'bg-accent/15 text-accent-ink border-accent/30',
      cyber: 'bg-cyber/15 text-cyber-ink border-cyber/30',
      success: 'bg-success/15 text-success border-success/30',
      warning: 'bg-warning/15 text-warning border-warning/30',
      danger: 'bg-danger/15 text-danger border-danger/35',
    },
    size: {
      xs: 'px-1.5 py-0.5 text-[10px] rounded',
      sm: 'px-2 py-0.5 text-[11px] rounded-md',
      md: 'px-2.5 py-0.5 text-xs rounded-lg',
    },
    pill: { true: 'rounded-full', false: '' },
  },
  defaultVariants: { tone: 'neutral', size: 'xs', pill: false },
});

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>['tone']>;
export type BadgeProps = ComponentProps<'span'> & VariantProps<typeof badgeVariants>;

export function Badge({ tone, size, pill, className, ...rest }: BadgeProps): ReactElement {
  return <span className={cn(badgeVariants({ tone, size, pill }), className)} {...rest} />;
}
