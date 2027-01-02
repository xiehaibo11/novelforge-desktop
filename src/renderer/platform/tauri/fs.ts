// 文件能力的 Tauri 实现。内容一律按字节原样过桥（不包 JSON），路径范围由 Rust 一侧把关。
import { invoke } from '@tauri-apps/api/core';
import type { BookCounts, PlatformFileStat, PlatformFs } from '../../../main/platform/types';
import { call, toHostError } from './invoke';

/** 正常是 ArrayBuffer；Tauri 退回 postMessage 通道时会是数字数组 */
type RawBytes = ArrayBuffer | Uint8Array | number[];

// ignoreBOM 为 true 表示保留开头的 BOM，与 Node 的 readFile(path, 'utf8') 一致
const UTF8 = new TextDecoder('utf-8', { ignoreBOM: true });

function toBytes(raw: RawBytes): Uint8Array {
  return raw instanceof Uint8Array ? raw : new Uint8Array(raw);
}

/** 请求头只能放 ASCII，路径按 UTF-8 转成 base64 再放 */
function headerPath(path: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(path)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

async function readBytes(path: string): Promise<Uint8Array> {
  return toBytes(await call<RawBytes>('fs_read', { path }));
}

async function writeRaw(path: string, data: string | Uint8Array, atomic: boolean): Promise<void> {
  // TextEncoder 会把落单的代理字符换成 U+FFFD，和 Node 写文件时一样
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  try {
    await invoke('fs_write', bytes, {
      headers: { 'x-nf-path': headerPath(path), 'x-nf-atomic': atomic ? '1' : '0' },
    });
  } catch (raw: unknown) {
    throw toHostError(raw);
  }
}

export const tauriFs: PlatformFs = {
  readBookCounts: (names) => call<(BookCounts | null)[]>('fs_book_counts', { names }),
  readText: async (path) => UTF8.decode(await readBytes(path)),
  readBytes,
  write: (path, data) => writeRaw(path, data, false),
  writeAtomic: (path, text) => writeRaw(path, text, true),
  exists: (path) => call<boolean>('fs_exists', { path }).catch(() => false),
  stat: (path) => call<PlatformFileStat>('fs_stat', { path }),
  readDir: (path) => call<string[]>('fs_read_dir', { path }),
  mkdir: (path) => call<void>('fs_mkdir', { path }),
  copyFile: (from, to) => call<void>('fs_copy_file', { from, to }),
  rename: (from, to) => call<void>('fs_rename', { from, to }),
  remove: (path, options) =>
    call<void>('fs_remove', { path, recursive: options?.recursive === true }),
};
