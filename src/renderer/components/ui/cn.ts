// 组件库的类名工具。
import { clsx } from 'clsx';
import type { ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** 合并类名：后写的同类工具类盖掉先写的，调用处才能用 className 微调组件 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** 键盘焦点环：所有能点、能输入的组件都带。用青色，与橙色主按钮分得开 */
export const FOCUS_RING =
  'outline-none focus-visible:ring-2 focus-visible:ring-cyber/70 focus-visible:ring-offset-1 focus-visible:ring-offset-surface';
