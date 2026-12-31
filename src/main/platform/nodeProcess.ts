// Node 版的子进程运行：只给测试用。语义见 platform/types.ts 的 PlatformProcessOptions，Rust 实现必须与这里一致。
import { spawn } from 'node:child_process';
import os from 'node:os';
import type { PlatformProcessOptions, PlatformProcessResult } from './types';

function abortError(): Error {
  return Object.assign(new Error('已中止'), { name: 'AbortError' });
}

export function runNodeProcess(
  binaryPath: string,
  args: readonly string[],
  options: PlatformProcessOptions,
): Promise<PlatformProcessResult> {
  if (options.signal?.aborted) {
    return Promise.reject(abortError());
  }
  return new Promise((resolve, reject) => {
    const env: NodeJS.ProcessEnv = { ...process.env, ...options.env };
    for (const key of options.stripEnv ?? []) {
      delete env[key];
    }

    const child = spawn(binaryPath, [...args], {
      shell: false,
      env,
      cwd: options.cwd ?? os.tmpdir(),
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    // 子进程没读完提示词就退出时，写入会报 EPIPE；结果以退出码为准，这里不让它变成未捕获异常
    child.stdin.on('error', () => undefined);

    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;
    let killTimer: NodeJS.Timeout | undefined;
    const repliedRuleIndexes = new Set<number>();
    const autoReply = options.autoReply ?? [];

    const handleAbort = (): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
      child.kill('SIGTERM');
      const forceTimer = setTimeout(() => {
        if (child.exitCode === null && child.signalCode === null) {
          child.kill('SIGKILL');
        }
      }, 800);
      forceTimer.unref();
      reject(abortError());
    };
    options.signal?.addEventListener('abort', handleAbort, { once: true });

    const checkAutoReply = (): void => {
      const combined = `${stdout}\n${stderr}`;
      autoReply.forEach((rule, idx) => {
        if (!repliedRuleIndexes.has(idx) && rule.match.test(combined)) {
          repliedRuleIndexes.add(idx);
          if (!child.stdin.destroyed && child.stdin.writable) {
            child.stdin.write(rule.reply, 'utf8');
          }
        }
      });
    };

    const finish = (code: number | null): void => {
      if (settled) return;
      settled = true;
      options.signal?.removeEventListener('abort', handleAbort);
      clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
      resolve({ code, stdout, stderr, timedOut });
    };

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
      killTimer = setTimeout(() => {
        // child.killed 只表示“信号已发出”，忽略 SIGTERM 的进程仍会存活，必须看 exitCode/signalCode
        if (child.exitCode === null && child.signalCode === null) {
          child.kill('SIGKILL');
          // SIGKILL 后不再等待 'close'（管道可能仍被占用），直接以超时结束
          finish(null);
        }
      }, 2000);
      killTimer.unref();
    }, options.timeoutMs);

    // setEncoding 自带跨块拼字：一个汉字被切成两块时不会出现 �
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
      options.onStdout?.(chunk);
      checkAutoReply();
    });
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
      options.onStderr?.(chunk);
      checkAutoReply();
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      options.signal?.removeEventListener('abort', handleAbort);
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => finish(code));

    if (options.stdin !== undefined) {
      child.stdin.write(options.stdin, 'utf8');
      child.stdin.end();
    } else if (autoReply.length === 0) {
      child.stdin.end();
    }
  });
}
