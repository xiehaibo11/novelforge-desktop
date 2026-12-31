// 演示宿主，仅开发用：书稿存在内存里，没有命令行、网络和密钥。
// 用途是让整个应用在普通浏览器里跑起来（npx vite 后打开 /?demo），给界面改动截图自查。刷新页面数据就没了。
import type { CoreHosts } from '../../../main/core';
import type { Platform, PlatformErrorCode, PlatformFileStat } from '../../../main/platform/types';

function fail(code: PlatformErrorCode, message: string): Error {
  return Object.assign(new Error(message), { code });
}

function unavailable(what: string): () => Promise<never> {
  return () => Promise.reject(new Error(`演示模式没有${what}`));
}

function createMemoryFs(): Platform['fs'] {
  const files = new Map<string, Uint8Array>();
  const dirs = new Set<string>(['/']);
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const parentOf = (path: string): string => path.slice(0, path.lastIndexOf('/')) || '/';
  const isDir = (path: string): boolean =>
    dirs.has(path) || [...files.keys()].some((file) => file.startsWith(`${path}/`));
  const makeDirs = (path: string): void => {
    for (let dir = path; dir !== '/' && !dirs.has(dir); dir = parentOf(dir)) dirs.add(dir);
  };
  const read = (path: string): Uint8Array => {
    const data = files.get(path);
    if (!data) throw fail(isDir(path) ? 'EISDIR' : 'ENOENT', `没有这个文件：${path}`);
    return data;
  };
  const write = (path: string, data: string | Uint8Array): void => {
    makeDirs(parentOf(path));
    files.set(path, typeof data === 'string' ? encoder.encode(data) : data.slice());
  };
  const stat = (path: string): PlatformFileStat => {
    const data = files.get(path);
    if (!data && !isDir(path)) throw fail('ENOENT', `没有这个路径：${path}`);
    return { size: data?.length ?? 0, mtimeMs: Date.now(), isFile: Boolean(data), isDirectory: !data };
  };
  return {
    readText: async (path) => decoder.decode(read(path)),
    readBytes: async (path) => read(path).slice(),
    write: async (path, data) => write(path, data),
    writeAtomic: async (path, text) => write(path, text),
    exists: async (path) => files.has(path) || isDir(path),
    stat: async (path) => stat(path),
    readDir: async (path) => {
      if (!isDir(path)) throw fail('ENOENT', `没有这个目录：${path}`);
      const names = [...files.keys(), ...dirs]
        .filter((entry) => entry.startsWith(`${path}/`))
        .map((entry) => entry.slice(path.length + 1).split('/')[0]);
      return [...new Set(names)];
    },
    mkdir: async (path) => makeDirs(path),
    copyFile: async (from, to) => write(to, read(from)),
    rename: async (from, to) => {
      write(to, read(from));
      files.delete(from);
    },
    remove: async (path) => {
      files.delete(path);
      for (const file of [...files.keys()]) if (file.startsWith(`${path}/`)) files.delete(file);
      for (const dir of [...dirs]) if (dir === path || dir.startsWith(`${path}/`)) dirs.delete(dir);
    },
  };
}

export function createDemoPlatform(): Platform {
  return {
    fs: createMemoryFs(),
    process: { run: unavailable('命令行') },
    http: { fetch: unavailable('网络') },
    secrets: { isAvailable: async () => false, encrypt: unavailable('密钥'), decrypt: unavailable('密钥') },
    shell: {
      openExternal: async () => undefined,
      openPath: async () => undefined,
      pickFile: async () => null,
      pickSavePath: async () => null,
    },
    env: {
      homeDir: '/demo/home',
      tempDir: '/demo/tmp',
      dataDir: '/demo/novelforge-data',
      platform: 'darwin',
      get: () => undefined,
    },
  };
}

export function createDemoHosts(): CoreHosts {
  const none = unavailable('独立窗口');
  return {
    readerView: {
      open: none,
      resize: () => undefined,
      reload: () => undefined,
      close: () => undefined,
      getAuthStatus: none,
      clearAuthSession: none,
      fetchWithSession: none,
    },
    creatorPortal: {
      open: none,
      resize: () => undefined,
      reload: () => undefined,
      close: () => undefined,
      getAuthStatus: none,
      getAllAuthStatuses: none,
      logout: none,
    },
    openFanqiePage: () => {
      throw new Error('演示模式没有独立窗口');
    },
  };
}
