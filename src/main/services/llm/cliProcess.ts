import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export function buildAugmentedPath(): string {
  const home = os.homedir();
  const extraDirs = [
    '/opt/homebrew/bin',
    '/opt/homebrew/sbin',
    '/usr/local/bin',
    path.join(home, '.local/bin'),
    path.join(home, '.npm-global/bin'),
    path.join(home, '.volta/bin'),
    path.join(home, '.asdf/shims'),
  ];
  const existing = (process.env.PATH ?? '').split(path.delimiter).filter((p) => p.length > 0);
  const merged = Array.from(new Set([...extraDirs, ...existing]));
  return merged.join(path.delimiter);
}

export async function resolveCliBinary(
  binaryName: 'claude' | 'codex' | 'agy' | 'gemini',
): Promise<string | null> {
  const dirs = buildAugmentedPath().split(path.delimiter);
  for (const dir of dirs) {
    const candidate = path.join(dir, binaryName);
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // keep probing
    }
  }
  return null;
}

export interface ExecResult {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
  readonly timedOut: boolean;
}

export interface CliAutoReplyRule {
  readonly match: RegExp;
  readonly reply: string;
}

export function runCliProcess(
  binaryPath: string,
  args: readonly string[],
  options: {
    readonly stdinText?: string;
    readonly timeoutMs: number;
    readonly stripEnvKeys?: readonly string[];
    readonly env?: Readonly<Record<string, string>>;
    readonly autoConfirmPrompts?: readonly CliAutoReplyRule[];
    readonly onOutputChunk?: (chunk: string) => void;
    readonly onStdoutChunk?: (chunk: string) => void;
    readonly signal?: AbortSignal;
  },
): Promise<ExecResult> {
  return new Promise((resolve, reject) => {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      PATH: buildAugmentedPath(),
      NO_COLOR: '1',
      ...options.env,
    };
    for (const key of options.stripEnvKeys ?? []) {
      delete env[key];
    }

    const child = spawn(binaryPath, [...args], {
      shell: false,
      env,
      cwd: os.tmpdir(),
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;
    const repliedRuleIndexes = new Set<number>();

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
      reject(Object.assign(new Error('生成已由用户手动停止'), { name: 'AbortError' }));
    };

    if (options.signal?.aborted) {
      child.kill('SIGTERM');
      reject(Object.assign(new Error('生成已由用户手动停止'), { name: 'AbortError' }));
      return;
    }
    options.signal?.addEventListener('abort', handleAbort, { once: true });

    const checkAutoConfirm = (combined: string): void => {
      if (!options.autoConfirmPrompts || options.autoConfirmPrompts.length === 0) {
        return;
      }
      options.autoConfirmPrompts.forEach((rule, idx) => {
        if (!repliedRuleIndexes.has(idx) && rule.match.test(combined)) {
          repliedRuleIndexes.add(idx);
          try {
            if (!child.stdin.destroyed && child.stdin.writable) {
              child.stdin.write(rule.reply, 'utf8');
            }
          } catch {
            // Ignore write race if child already exited
          }
        }
      });
    };

    let killTimer: NodeJS.Timeout | undefined;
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

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
      options.onOutputChunk?.(chunk);
      options.onStdoutChunk?.(chunk);
      checkAutoConfirm(`${stdout}\n${stderr}`);
    });
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
      options.onOutputChunk?.(chunk);
      checkAutoConfirm(`${stdout}\n${stderr}`);
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      options.signal?.removeEventListener('abort', handleAbort);
      clearTimeout(timer);
      reject(err);
    });

    child.on('close', (code) => {
      finish(code);
    });

    if (options.stdinText !== undefined) {
      child.stdin.write(options.stdinText, 'utf8');
      child.stdin.end();
    } else if (!options.autoConfirmPrompts || options.autoConfirmPrompts.length === 0) {
      child.stdin.end();
    }
  });
}
