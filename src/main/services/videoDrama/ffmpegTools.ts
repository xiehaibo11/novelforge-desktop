import { getPlatform } from '../../platform';
import * as path from '../../platform/path';

/** 退出码非零或超时都算失败，错误信息里带上程序自己打印的原因 */
export async function execFileAsync(
  file: string,
  args: readonly string[],
  options: { readonly timeout: number; readonly signal?: AbortSignal },
): Promise<{ stdout: string; stderr: string }> {
  const result = await getPlatform().process.run(file, args, {
    timeoutMs: options.timeout,
    signal: options.signal,
  });
  if (result.timedOut || result.code !== 0) {
    throw new Error(`Command failed: ${file} ${args.join(' ')}\n${result.stderr}`);
  }
  return { stdout: result.stdout, stderr: result.stderr };
}

const BINARY_SEARCH_DIRS = [
  '/opt/homebrew/bin',
  '/usr/local/bin',
  '/usr/bin',
  '/bin',
];

export async function findExecutable(name: string): Promise<string | null> {
  for (const dir of BINARY_SEARCH_DIRS) {
    const candidate = path.join(dir, name);
    if (await getPlatform().fs.exists(candidate)) {
      return candidate;
    }
  }
  try {
    // 宿主只运行白名单里写了绝对路径的程序
    const { stdout } = await execFileAsync('/usr/bin/which', [name], { timeout: 3000 });
    const resolved = stdout.trim().split('\n')[0]?.trim();
    return resolved || null;
  } catch {
    return null;
  }
}
