// 调 Rust 命令的唯一入口：把 Rust 回来的 { code, message } 还原成带 code 的 Error。
import { invoke } from '@tauri-apps/api/core';

export class HostError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = code === 'ABORTED' ? 'AbortError' : 'HostError';
  }
}

function isCodeMessage(value: unknown): value is { code: string; message: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { code?: unknown }).code === 'string' &&
    typeof (value as { message?: unknown }).message === 'string'
  );
}

export function toHostError(raw: unknown): HostError {
  if (raw instanceof HostError) return raw;
  if (isCodeMessage(raw)) return new HostError(raw.code, raw.message);
  // 认不出来的失败一律算 EIO，绝不能算成 ENOENT（见 platform/types.ts）
  return new HostError('EIO', typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : '宿主调用失败');
}

/** 提示词常被 slice 截断，可能留下半个表情符号；Rust 的 JSON 解析不收，这里先修好 */
export function wellFormed(text: string): string {
  return text.toWellFormed();
}

export async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (raw: unknown) {
    throw toHostError(raw);
  }
}
