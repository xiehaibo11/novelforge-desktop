// IPC 通道注册封装：先移除旧处理器再注册。

import type { IpcMainInvokeEvent } from 'electron';
import { ipcMain } from 'electron';
import type { IpcChannel } from '../../shared/ipc';
import type { Result } from '../../shared/types';

export function registerChannel<T>(
  channel: IpcChannel,
  handler: (event: IpcMainInvokeEvent, ...args: unknown[]) => Promise<Result<T>>,
): void {
  ipcMain.removeHandler(channel);
  ipcMain.handle(channel, handler);
}
