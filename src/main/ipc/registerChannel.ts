// 通道注册表：界面层和核心同在一个 JS 环境里，调用不再过 Electron IPC，直接按通道名找处理函数。

import type { IpcChannel } from '../../shared/ipc';
import type { Result } from '../../shared/types';

/** 第一个参数是原来 Electron 事件对象的位置，现在恒为 null；留着它，各通道的处理函数就不用改形状 */
type ChannelHandler = (event: null, ...args: unknown[]) => Promise<Result<unknown>>;

const handlers = new Map<IpcChannel, ChannelHandler>();

export function registerChannel<T>(
  channel: IpcChannel,
  handler: (event: null, ...args: unknown[]) => Promise<Result<T>>,
): void {
  handlers.set(channel, handler);
}

export async function invokeChannel(channel: IpcChannel, args: readonly unknown[]): Promise<Result<unknown>> {
  const handler = handlers.get(channel);
  if (!handler) {
    throw new Error(`通道 ${channel} 尚未注册处理函数`);
  }
  return handler(null, ...args);
}
