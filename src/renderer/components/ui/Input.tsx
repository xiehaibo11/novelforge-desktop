import type { ComponentProps, ReactElement } from 'react';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { cn } from './cn';
import { useFieldControl } from './Field';

/** 输入类控件共用的外观；原生 select 也用它（`className={inputVariants({ size: 'sm' })}`） */
export const inputVariants = cva(
  'w-full bg-panel border border-border text-slate-100 placeholder:text-slate-500 transition-colors outline-none focus-visible:border-cyber/70 focus-visible:ring-2 focus-visible:ring-cyber/30 disabled:opacity-50',
  {
    variants: {
      size: {
        xs: 'px-2.5 py-1 text-[11px] rounded-lg',
        sm: 'px-3 py-1.5 text-xs rounded-lg',
        md: 'px-3.5 py-2.5 text-sm rounded-xl',
      },
    },
    defaultVariants: { size: 'md' },
  },
);

export type InputProps = Omit<ComponentProps<'input'>, 'size'> & VariantProps<typeof inputVariants>;

export function Input({ size, className, id, type = 'text', ...rest }: InputProps): ReactElement {
  const field = useFieldControl(id);
  return <input type={type} className={cn(inputVariants({ size }), className)} {...field} {...rest} />;
}
