import type { ReactElement } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from './cn';

export interface SpinnerProps {
  readonly className?: string;
}

/** 转圈的等待图标。默认与按钮里的小图标同大，换尺寸用 className */
export function Spinner({ className }: SpinnerProps): ReactElement {
  return <Loader2 aria-hidden className={cn('w-3.5 h-3.5 shrink-0 animate-spin', className)} />;
}
