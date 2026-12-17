import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export function createTempDirTracker(): {
  create: (prefix: string) => Promise<string>;
  cleanup: () => Promise<void>;
} {
  const dirs: string[] = [];
  return {
    async create(prefix: string): Promise<string> {
      const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
      dirs.push(dir);
      return dir;
    },
    async cleanup(): Promise<void> {
      for (const dir of dirs.splice(0)) {
        await fs.rm(dir, { recursive: true, force: true });
      }
    },
  };
}
