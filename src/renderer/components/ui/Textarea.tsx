import type { ComponentProps, ReactElement } from 'react';
import type { VariantProps } from 'class-variance-authority';
import { cn } from './cn';
import { useFieldControl } from './Field';
import { inputVariants } from './Input';

export type TextareaProps = ComponentProps<'textarea'> & VariantProps<typeof inputVariants>;

export function Textarea({ size, className, id, ...rest }: TextareaProps): ReactElement {
  const field = useFieldControl(id);
  return <textarea className={cn(inputVariants({ size }), 'leading-relaxed', className)} {...field} {...rest} />;
}
