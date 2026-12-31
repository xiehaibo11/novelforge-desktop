// 密钥加解密的 Tauri 实现：钥匙在系统钥匙串里，加解密在 Rust 一侧做。
import type { PlatformSecrets } from '../../../main/platform/types';
import { call, wellFormed } from './invoke';

export const tauriSecrets: PlatformSecrets = {
  isAvailable: () => call<boolean>('secrets_is_available').catch(() => false),
  encrypt: (plain) => call<string>('secrets_encrypt', { plain: wellFormed(plain) }),
  // 解不开会抛错，调用方靠这个保留原来的密文
  decrypt: (cipherText) => call<string>('secrets_decrypt', { cipherText }),
};
