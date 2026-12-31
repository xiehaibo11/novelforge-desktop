// 系统外壳的 Tauri 实现：打开链接和文件夹、文件选择对话框。能打开什么、选中的路径放行给谁，都由 Rust 一侧决定。
import type { PlatformShell } from '../../../main/platform/types';
import { call } from './invoke';

export const tauriShell: PlatformShell = {
  openExternal: (url) => call<void>('shell_open_external', { url }),
  openPath: (path) => call<void>('shell_open_path', { path }),
  pickFile: (options) =>
    call<string | null>('shell_pick_file', { title: options.title, filters: options.filters }),
  pickSavePath: (options) =>
    call<string | null>('shell_pick_save_path', {
      title: options.title,
      defaultName: options.defaultName,
      filters: options.filters,
    }),
};
