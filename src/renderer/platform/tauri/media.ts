// 本地视频素材的地址：走 Tauri 的 asset 协议，Rust 一侧只放行 <书稿目录>/video-studio（见 src-tauri/src/app.rs）。
import { convertFileSrc, isTauri } from '@tauri-apps/api/core';

/** 不在 Tauri 里（浏览器预览、测试）时没有这个协议，返回 null */
export function localMediaUrl(filePath: string): string | null {
  return isTauri() ? convertFileSrc(filePath) : null;
}
