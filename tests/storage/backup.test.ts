import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { backupData } from '../../src/main/services/storage/backup';
import { StorageService } from '../../src/main/services/storageService';

const tempDirs: string[] = [];
afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

async function newDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-backup-'));
  tempDirs.push(dir);
  return dir;
}

describe('书稿自动备份', () => {
  it('抄下整套存档；没有变动不重复备份；备份能直接读出原来的书', async () => {
    const dir = await newDir();
    const storage = new StorageService(dir);
    const { project } = await storage.createProject({ title: '《武堂》' });
    await fs.writeFile(path.join(dir, `project-assets-${project.id}.json.corrupt.1`), '坏的');

    const target = await storage.backupData();
    expect(target).not.toBeNull();
    expect(await storage.backupData()).toBeNull();
    expect((await fs.readdir(target ?? '')).some((name) => name.includes('corrupt'))).toBe(false);

    await storage.updateProject({ title: '《改坏了》' });
    const restored = new StorageService(target ?? '');
    expect((await restored.loadWorkspace()).project.title).toBe('《武堂》');
  });

  it('最近的 24 份都留，更早的每天只留最后一份，超过 14 天的清掉', async () => {
    const dir = await newDir();
    const root = path.join(dir, 'backups');
    const old = ['2026-11-01_100000', '2026-12-01_100000', '2026-12-01_200000', '2026-12-02_100000'];
    const recent = Array.from({ length: 24 }, (_, i) => `2026-12-30_${String(i).padStart(2, '0')}0000`);
    for (const name of [...old, ...recent]) await fs.mkdir(path.join(root, name), { recursive: true });
    for (let day = 3; day <= 13; day += 1) await fs.mkdir(path.join(root, `2026-12-${String(day).padStart(2, '0')}_100000`));
    const file = path.join(dir, 'projects.json');
    await fs.writeFile(file, '{}');
    await fs.utimes(file, new Date(), new Date(Date.now() + 60_000));

    await backupData({ dataDir: dir }, new Date(2026, 11, 31, 8, 0, 0));
    const left = await fs.readdir(root);
    expect(left).toContain('2026-12-31_080000');
    expect(left).toContain('2026-12-30_230000');
    expect(left).toContain('2026-12-02_100000');
    // 12 月 31、30 日加上 2～13 日正好 14 天
    expect(left).not.toContain('2026-12-01_200000');
    expect(left).not.toContain('2026-11-01_100000');
    expect(left).not.toContain('partial');
  });
});
