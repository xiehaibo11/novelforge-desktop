import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

export const execFileAsync = promisify(execFile);

const BINARY_SEARCH_DIRS = [
  '/opt/homebrew/bin',
  '/usr/local/bin',
  '/usr/bin',
  '/bin',
];

export async function findExecutable(name: string): Promise<string | null> {
  for (const dir of BINARY_SEARCH_DIRS) {
    const candidate = path.join(dir, name);
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // continue
    }
  }
  try {
    const { stdout } = await execFileAsync('which', [name], { timeout: 3000 });
    const resolved = stdout.trim().split('\n')[0]?.trim();
    return resolved || null;
  } catch {
    return null;
  }
}
