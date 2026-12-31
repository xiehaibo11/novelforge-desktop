// 宿主能力的 Node 实现：只给测试用，由 tests/setup.ts 注入。核心代码不得引用本文件（界面层里没有 node:*）。
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { runNodeProcess } from './nodeProcess';
import type { Platform, PlatformEnv, PlatformFs } from './types';

const nodeFs: PlatformFs = {
  readText: (target) => fs.readFile(target, 'utf8'),
  readBytes: (target) => fs.readFile(target),
  write: async (target, data) => {
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, data);
  },
  writeAtomic: async (target, text) => {
    const tmpPath = `${target}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
    await fs.mkdir(path.dirname(target), { recursive: true });
    try {
      const handle = await fs.open(tmpPath, 'w');
      try {
        await handle.writeFile(text, 'utf8');
        // 先落盘再改名：断电或系统崩溃时不会留下「名字已换、内容为空」的存档
        await handle.sync();
      } finally {
        await handle.close();
      }
      await fs.rename(tmpPath, target);
    } catch (err: unknown) {
      await fs.rm(tmpPath, { force: true }).catch(() => undefined);
      throw err;
    }
  },
  exists: (target) =>
    fs.access(target).then(
      () => true,
      () => false,
    ),
  stat: async (target) => {
    const stat = await fs.stat(target);
    return { size: stat.size, mtimeMs: stat.mtimeMs, isFile: stat.isFile(), isDirectory: stat.isDirectory() };
  },
  readDir: (target) => fs.readdir(target),
  mkdir: async (target) => {
    await fs.mkdir(target, { recursive: true });
  },
  copyFile: (from, to) => fs.copyFile(from, to),
  rename: (from, to) => fs.rename(from, to),
  remove: (target, options) => fs.rm(target, { force: true, recursive: options?.recursive ?? false }),
};

function unavailable(what: string): never {
  throw new Error(`测试环境没有${what}`);
}

export function createNodePlatform(overrides?: { readonly dataDir?: string }): Platform {
  // 全部用取值函数：测试会中途改 CODEX_HOME、process.platform
  const env: PlatformEnv = {
    get homeDir(): string {
      return os.homedir();
    },
    get tempDir(): string {
      return os.tmpdir();
    },
    get dataDir(): string {
      return overrides?.dataDir ?? path.join(os.tmpdir(), 'novelforge-test-data');
    },
    get platform(): PlatformEnv['platform'] {
      return process.platform as PlatformEnv['platform'];
    },
    get: (name) => process.env[name],
  };
  return {
    fs: nodeFs,
    process: { run: runNodeProcess },
    // 调用时再取 globalThis.fetch：测试用 vi.stubGlobal 换掉它
    http: { fetch: (url, init) => globalThis.fetch(url, init) },
    secrets: {
      isAvailable: async () => false,
      encrypt: async () => unavailable('系统钥匙串'),
      decrypt: async () => unavailable('系统钥匙串'),
    },
    shell: {
      openExternal: async () => unavailable('系统浏览器'),
      openPath: async () => unavailable('访达'),
      pickFile: async () => unavailable('文件对话框'),
      pickSavePath: async () => unavailable('文件对话框'),
    },
    env,
  };
}
