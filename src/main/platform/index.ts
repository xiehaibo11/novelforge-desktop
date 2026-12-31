// 宿主能力的存取点。这里不引用任何具体实现：Tauri 实现由界面入口注入，Node 实现由测试的 setup 注入。
import type { Platform } from './types';

export type * from './types';

let current: Platform | null = null;

export function setPlatform(platform: Platform): void {
  current = platform;
}

/** 每次用的时候再取，不要在模块加载时存下来：测试会中途换实现 */
export function getPlatform(): Platform {
  if (!current) {
    throw new Error('宿主能力尚未注入：请先调用 setPlatform');
  }
  return current;
}
