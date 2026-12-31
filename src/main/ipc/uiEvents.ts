// 核心推给界面的事件（写作进度、短剧进度、立项对话流）。
// 同步派发：处理函数里先发的进度，一定比这次调用的结果先到界面。

import type { IpcChannel } from '../../shared/ipc';

type Listener = (payload: unknown) => void;

const listeners = new Map<IpcChannel, Set<Listener>>();

/** 订阅和退订都是同步的，返回退订函数 */
export function onUiEvent<T>(channel: IpcChannel, listener: (payload: T) => void): () => void {
  const wrapped: Listener = (payload) => listener(payload as T);
  const set = listeners.get(channel) ?? new Set<Listener>();
  listeners.set(channel, set);
  set.add(wrapped);
  return () => {
    set.delete(wrapped);
  };
}

export function emitUiEvent(channel: IpcChannel, payload: unknown): void {
  for (const listener of [...(listeners.get(channel) ?? [])]) {
    try {
      // 每个监听器拿到自己的一份，界面改它不会影响核心手里的对象
      listener(structuredClone(payload));
    } catch (err: unknown) {
      // 界面监听器出错不能打断写作流程
      console.error(`[ui-event] ${channel} 的监听器出错`, err instanceof Error ? err.message : err);
    }
  }
}
