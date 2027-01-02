import type { BackgroundStatus } from './appTypes';

// 每个应用窗口单独创建。输入文字与写作进度只通知实际使用它们的组件。
export interface SessionText {
  readonly subscribe: (listener: () => void) => () => void;
  readonly read: () => string;
  readonly write: (value: string) => void;
}

export function createSessionText(): SessionText {
  let current = '';
  const listeners = new Set<() => void>();
  return {
    read: () => current,
    write(value) {
      if (value === current) return;
      current = value;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

export function createWriterStatus(): {
  readonly subscribe: SessionText['subscribe'];
  readonly read: SessionText['read'];
  readonly busy: () => boolean;
  readonly update: (status: BackgroundStatus | null) => void;
} {
  const status = createSessionText();
  return {
    subscribe: status.subscribe,
    read: status.read,
    busy: () => status.read() !== '',
    update: (value) => status.write(value?.active ? value.label || '写作中…' : ''),
  };
}

export type WriterStatus = ReturnType<typeof createWriterStatus>;
