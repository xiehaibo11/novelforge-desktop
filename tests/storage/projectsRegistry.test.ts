import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { StorageService } from '../../src/main/services/storageService';

describe('项目注册表的容错（B7 / B8）', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  async function newDir(): Promise<string> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-registry-'));
    tempDirs.push(dir);
    return dir;
  }

  it('B7：projects.json 解析损坏时备份该文件，并从 assets 文件补回所有书目', async () => {
    const dir = await newDir();
    const storage = new StorageService(dir);
    const a = await storage.createProject({ title: '《书A》' });
    const b = await storage.createProject({ title: '《书B》' });
    await fs.writeFile(path.join(dir, 'projects.json'), '{broken json', 'utf8');

    const ws = await new StorageService(dir).loadWorkspace();

    const ids = ws.projects.map((p) => p.id);
    expect(ids).toContain(a.project.id);
    expect(ids).toContain(b.project.id);
    const files = await fs.readdir(dir);
    expect(files.some((f) => f.startsWith('projects.json.corrupt.'))).toBe(true);
  });

  it('B7：读取报非解析错误（此处为 projects.json 是目录）时直接抛出，不改名备份', async () => {
    const dir = await newDir();
    await new StorageService(dir).loadWorkspace();
    await fs.rm(path.join(dir, 'projects.json'));
    await fs.mkdir(path.join(dir, 'projects.json'));

    await expect(new StorageService(dir).loadWorkspace()).rejects.toThrow();

    const stat = await fs.stat(path.join(dir, 'projects.json'));
    expect(stat.isDirectory()).toBe(true);
    const files = await fs.readdir(dir);
    expect(files.some((f) => f.includes('.corrupt.'))).toBe(false);
  });

  it('B8：注册表中缺 id 的条目被丢弃，不会回退成默认 id 与其他书共享 assets', async () => {
    const dir = await newDir();
    await new StorageService(dir).loadWorkspace();
    await fs.writeFile(
      path.join(dir, 'projects.json'),
      JSON.stringify({
        schemaVersion: 1,
        updatedAt: new Date().toISOString(),
        data: {
          activeProjectId: 'proj-a',
          projects: [{ title: '无 ID 的书' }, { id: 'proj-a', title: '《A书》' }],
        },
      }),
      'utf8',
    );

    const ws = await new StorageService(dir).loadWorkspace();

    expect(ws.projects.map((p) => p.id)).toEqual(['proj-a']);
    expect(ws.project.id).toBe('proj-a');
  });
});
