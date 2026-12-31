// 进程能力的 Tauri 实现：起进程、超时、杀进程组都在 Rust，这里把事件拼成和 Node 版一样的结果。
import { Channel } from '@tauri-apps/api/core';
import type {
  PlatformProcess,
  PlatformProcessOptions,
  PlatformProcessResult,
} from '../../../main/platform/types';
import { nextCallId } from './callId';
import { call, HostError, wellFormed } from './invoke';

type ProcessEvent =
  | { readonly type: 'stdout' | 'stderr'; readonly text: string }
  | { readonly type: 'exit'; readonly code: number | null; readonly timedOut: boolean };

const MAX_TIMEOUT_MS = 24 * 60 * 60 * 1000;

function aborted(): HostError {
  return new HostError('ABORTED', '已中止');
}

function wellFormedValues(record: Readonly<Record<string, string>> | undefined): Record<string, string> {
  return Object.fromEntries(Object.entries(record ?? {}).map(([key, value]) => [key, wellFormed(value)]));
}

function run(
  binaryPath: string,
  args: readonly string[],
  options: PlatformProcessOptions,
): Promise<PlatformProcessResult> {
  return new Promise((resolve, reject) => {
    const { signal, autoReply = [] } = options;
    if (signal?.aborted) {
      reject(aborted());
      return;
    }
    const id = nextCallId('proc');
    let stdout = '';
    let stderr = '';
    let settled = false;
    const replied = new Set<number>();

    const onAbort = (): void => {
      if (settled) return;
      settled = true;
      // Rust 先发 SIGTERM、800 毫秒后 SIGKILL；这里不等它，立刻回报
      void call('process_kill', { id }).catch(() => undefined);
      reject(aborted());
    };
    const settle = (): boolean => {
      if (settled) return false;
      settled = true;
      signal?.removeEventListener('abort', onAbort);
      return true;
    };
    const answerPrompts = (): void => {
      if (autoReply.length === 0 || replied.size >= autoReply.length) return;
      const combined = `${stdout}\n${stderr}`;
      autoReply.forEach((rule, index) => {
        if (replied.has(index) || !rule.match.test(combined)) return;
        replied.add(index);
        // 进程已经退出时写不进去，不用管
        void call('process_write_stdin', { id, text: wellFormed(rule.reply) }).catch(() => undefined);
      });
    };

    // 输出和退出结果走同一条通道：通道保证先后顺序，所以最后一块输出一定先于结果送到
    const onEvent = new Channel<ProcessEvent>((event) => {
      if (settled) return;
      if (event.type === 'exit') {
        if (settle()) resolve({ code: event.code, stdout, stderr, timedOut: event.timedOut });
        return;
      }
      if (event.type === 'stdout') {
        stdout += event.text;
        options.onStdout?.(event.text);
      } else {
        stderr += event.text;
        options.onStderr?.(event.text);
      }
      answerPrompts();
    });
    signal?.addEventListener('abort', onAbort, { once: true });

    const spec = {
      program: binaryPath,
      args: args.map(wellFormed),
      env: wellFormedValues(options.env),
      stripEnv: options.stripEnv ?? [],
      cwd: options.cwd ?? null,
      stdin: options.stdin === undefined ? null : wellFormed(options.stdin),
      keepStdinOpen: options.stdin === undefined && autoReply.length > 0,
      timeoutMs: Math.min(Math.max(0, Math.round(options.timeoutMs)), MAX_TIMEOUT_MS),
    };
    // 命令本身只在「启动不了」或「已中止」时失败；正常结束靠上面的 exit 事件
    call<void>('process_run', { id, spec, onEvent }).catch((error: unknown) => {
      if (settle()) reject(error);
    });
  });
}

export const tauriProcess: PlatformProcess = { run };
