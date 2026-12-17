import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { StorageService } from '../../src/main/services/storageService';

describe('StorageService.updateProject 指定 projectId', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  async function setupTwoBooks(): Promise<{ storage: StorageService; bookA: string; bookB: string }> {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-update-'));
    tempDirs.push(tmpDir);
    const storage = new StorageService(tmpDir);
    const a = await storage.createProject({ title: '《书A》' });
    const b = await storage.createProject({ title: '《书B》' });
    return { storage, bookA: a.project.id, bookB: b.project.id };
  }

  it('改非当前书只改那本书，不切换当前书', async () => {
    const { storage, bookA, bookB } = await setupTwoBooks();
    const updated = await storage.updateProject({ title: '《书A改》' }, bookA);
    expect(updated.id).toBe(bookA);

    const ws = await storage.loadWorkspace();
    expect(ws.project.id).toBe(bookB);
    expect(ws.project.title).toBe('《书B》');
    expect(ws.projects.find((p) => p.id === bookA)?.title).toBe('《书A改》');
  });

  it('不传 projectId 时仍改当前书', async () => {
    const { storage, bookB } = await setupTwoBooks();
    await storage.updateProject({ title: '《书B改》' });
    const ws = await storage.loadWorkspace();
    expect(ws.project.id).toBe(bookB);
    expect(ws.project.title).toBe('《书B改》');
  });

  it('目标书不存在时报错且不写入', async () => {
    const { storage } = await setupTwoBooks();
    await expect(storage.updateProject({ title: 'x' }, 'proj-missing')).rejects.toThrow('目标作品不存在');
  });
});
