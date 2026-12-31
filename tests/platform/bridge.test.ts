import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IPC_CHANNELS } from '@shared/ipc';
import type { WriterProgressEvent } from '@shared/types';
import { createCore } from '../../src/main/core';
import type { CoreHosts } from '../../src/main/core';
import { registerChannel } from '../../src/main/ipc/registerChannel';
import { emitUiEvent } from '../../src/main/ipc/uiEvents';
import { setPlatform } from '../../src/main/platform';
import { createNodePlatform } from '../../src/main/platform/node';
import { createDesktopApi } from '../../src/preload';

const tempDirs: string[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  setPlatform(createNodePlatform());
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

describe('进程内桥（代替 Electron IPC）', () => {
  it('参数和结果都是副本；进度先于结果到达；监听器出错不波及核心；退订立刻生效', async () => {
    const api = createDesktopApi();
    const order: string[] = [];
    const kept = { ok: true as const, data: { content: '核心手里的正文' } };
    registerChannel(IPC_CHANNELS.PROJECT_UPDATE, async (_event, rawPatch) => {
      (rawPatch as { title: string }).title = '核心改过';
      emitUiEvent(IPC_CHANNELS.WRITER_PROGRESS, { stageTitle: '第一幕' });
      order.push('处理完');
      return kept;
    });

    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const offBroken = api.onWriterProgress(() => {
      throw new Error('界面出错');
    });
    const seen: WriterProgressEvent[] = [];
    const off = api.onWriterProgress((event) => {
      order.push('进度');
      seen.push(event);
    });

    const patch = { title: '界面的书名' };
    const result = await api.updateProject(patch);
    order.push('结果');

    expect(patch.title).toBe('界面的书名');
    expect(result).toEqual(kept);
    expect(result).not.toBe(kept);
    expect(order).toEqual(['进度', '处理完', '结果']);
    expect(seen).toEqual([{ stageTitle: '第一幕' }]);
    expect(errorLog).toHaveBeenCalledTimes(1);

    off();
    offBroken();
    emitUiEvent(IPC_CHANNELS.WRITER_PROGRESS, { stageTitle: '第二幕' });
    expect(seen).toHaveLength(1);
  });

  it('没注册的通道直接报错，不会悄悄返回空', async () => {
    await expect(createDesktopApi().stopWriting()).rejects.toThrow('writer:stop');
  });
});

function fakeHosts(): CoreHosts {
  const status = { loggedIn: true, cookieCount: 3, checkedAt: '2026-12-31T00:00:00.000Z', note: '假登录态' };
  const nothing = (): void => undefined;
  return {
    readerView: {
      open: async (url) => url,
      resize: nothing,
      reload: nothing,
      close: nothing,
      getAuthStatus: async () => status,
      clearAuthSession: async () => ({ ...status, loggedIn: false }),
      fetchWithSession: async () => new Response('{}'),
    },
    creatorPortal: {
      open: async (_platform, _bounds, url) => url ?? '',
      resize: nothing,
      reload: nothing,
      close: nothing,
      getAuthStatus: async () => {
        throw new Error('用不到');
      },
      getAllAuthStatuses: async () => [],
      logout: async () => {
        throw new Error('用不到');
      },
    },
    openFanqiePage: () => {
      throw new Error('测试里不开发布窗口');
    },
  };
}

describe('createCore', () => {
  it('按宿主给的数据目录装配服务：能读出书库、调到宿主的阅读器、启动时就备份', async () => {
    const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-core-'));
    tempDirs.push(dataDir);
    setPlatform(createNodePlatform({ dataDir }));

    const core = await createCore(fakeHosts());
    try {
      const loaded = await core.desktopApi.loadWorkspace();
      expect(loaded.ok && loaded.data.projects.length).toBeGreaterThan(0);
      expect(await fs.readdir(dataDir)).toContain('projects.json');

      const auth = await core.desktopApi.getFanqieAuthStatus();
      expect(auth).toMatchObject({ ok: true, data: { note: '假登录态' } });

      await vi.waitFor(async () => expect(await fs.readdir(dataDir)).toContain('backups'));
    } finally {
      core.dispose();
    }
  });
});
