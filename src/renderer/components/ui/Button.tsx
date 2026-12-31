import type { ComponentProps, ReactElement } from 'react';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { cn, FOCUS_RING } from './cn';

// 不加 pointer-events-none：禁用的按钮仍要能显示 title 提示
export const buttonVariants = cva(
  ['inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50', FOCUS_RING],
  {
    variants: {
      variant: {
        /** 主操作：品牌色实底 */
        primary: 'bg-accent text-white font-semibold hover:brightness-[0.93]',
        /** 普通操作：灰底描边 */
        secondary: 'bg-panel text-slate-200 border border-border font-medium hover:bg-canvas',
        /** 次要强调：浅色底加同色字，颜色由 tone 决定 */
        tinted: 'border font-semibold',
        /** 不抢眼的操作：只有文字，悬停才有底 */
        ghost: 'text-slate-400 font-medium hover:text-slate-100 hover:bg-slate-600/25',
        /** 删除、重试这类危险或出错后的操作 */
        danger: 'bg-danger/15 text-danger border border-danger/40 font-semibold hover:bg-danger/25',
        /** 行内文字链接 */
        link: 'text-slate-400 font-medium hover:text-accent-ink',
      },
      tone: { cyber: '', accent: '', success: '', warning: '' },
      size: {
        xs: 'px-2.5 py-1 text-[11px] rounded-lg',
        sm: 'px-3 py-1.5 text-xs rounded-lg',
        md: 'px-3.5 py-2 text-xs rounded-xl',
        lg: 'px-4 py-2 text-sm rounded-xl',
      },
    },
    compoundVariants: [
      { variant: 'tinted', tone: 'cyber', className: 'bg-cyber/15 text-cyber-ink border-cyber/40 hover:bg-cyber/25' },
      { variant: 'tinted', tone: 'accent', className: 'bg-accent/15 text-accent-ink border-accent/40 hover:bg-accent/25' },
      { variant: 'tinted', tone: 'success', className: 'bg-success/15 text-success border-success/40 hover:bg-success/25' },
      { variant: 'tinted', tone: 'warning', className: 'bg-warning/15 text-warning border-warning/40 hover:bg-warning/25' },
      { variant: 'link', className: 'p-0 rounded' },
    ],
    defaultVariants: { variant: 'secondary', tone: 'cyber', size: 'sm' },
  },
);

export type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants>;

export function Button({ variant, tone, size, className, type = 'button', ...rest }: ButtonProps): ReactElement {
  return <button type={type} className={cn(buttonVariants({ variant, tone, size }), className)} {...rest} />;
}
