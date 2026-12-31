import { getPlatform } from '../../platform';
import * as path from '../../platform/path';

export function buildAugmentedPath(): string {
  const { env } = getPlatform();
  const home = env.homeDir;
  const extraDirs = [
    '/opt/homebrew/bin',
    '/opt/homebrew/sbin',
    '/usr/local/bin',
    path.join(home, '.local/bin'),
    path.join(home, '.npm-global/bin'),
    path.join(home, '.volta/bin'),
    path.join(home, '.asdf/shims'),
  ];
  const existing = (env.get('PATH') ?? '').split(path.delimiter).filter((p) => p.length > 0);
  const merged = Array.from(new Set([...extraDirs, ...existing]));
  return merged.join(path.delimiter);
}

export async function resolveCliBinary(
  binaryName: 'claude' | 'codex' | 'agy' | 'gemini',
): Promise<string | null> {
  const dirs = buildAugmentedPath().split(path.delimiter);
  for (const dir of dirs) {
    const candidate = path.join(dir, binaryName);
    if (await getPlatform().fs.exists(candidate)) {
      return candidate;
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

/** 超时、中止、杀进程的细节都在宿主里（见 platform/types.ts）；这里只补上命令行都要的环境变量 */
export async function runCliProcess(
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
  try {
    return await getPlatform().process.run(binaryPath, args, {
      env: { PATH: buildAugmentedPath(), NO_COLOR: '1', ...options.env },
      stripEnv: options.stripEnvKeys,
      stdin: options.stdinText,
      autoReply: options.autoConfirmPrompts,
      timeoutMs: options.timeoutMs,
      signal: options.signal,
      onStdout: (chunk) => {
        options.onOutputChunk?.(chunk);
        options.onStdoutChunk?.(chunk);
      },
      onStderr: options.onOutputChunk,
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw Object.assign(new Error('生成已由用户手动停止'), { name: 'AbortError' });
    }
    throw err;
  }
}
