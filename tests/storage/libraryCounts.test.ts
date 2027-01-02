import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { setPlatform } from '../../src/main/platform';
import { createNodePlatform } from '../../src/main/platform/node';
import { StorageService } from '../../src/main/services/storageService';
import { assetsFileName } from '../../src/main/services/storage/normalizers';

const dirs: string[] = [];
afterEach(async () => {
  setPlatform(createNodePlatform());
  await Promise.all(dirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

describe('书库摘要批量读取', () => {
  it('当前书只读一次，其他书优先用统计值，缺失的一本保留原读取逻辑', async () => {
    const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'book-counts-'));
    dirs.push(dataDir);
    const host = createNodePlatform({ dataDir });
    setPlatform(host);
    const storage = new StorageService(dataDir);
    const first = await storage.loadWorkspace();
    const second = await storage.createProject({ title: '第二本' });
    const active = await storage.createProject({ title: '当前书' });
    const readText = vi.fn(host.fs.readText);
    const names = active.projects.slice(1).map((p) => assetsFileName(p.id));
    const readBookCounts = vi.fn(async () => [{ chapterCount: 1500, totalWordCount: 6000000 }, null]);
    setPlatform({ ...host, fs: { ...host.fs, readText, readBookCounts } });
    const next = await storage.loadWorkspace();
    expect(readBookCounts).toHaveBeenCalledWith(names);
    expect(next.projects.map((p) => p.id)).toEqual(active.projects.map((p) => p.id));
    expect(next.projects[1]).toMatchObject({ id: second.project.id, chapterCount: 1500, totalWordCount: 6000000 });
    expect(next.projects[2]).toEqual(first.projects[0]);
    const reads = readText.mock.calls.map(([p]) => path.basename(p));
    expect(reads.filter((n) => n === assetsFileName(active.project.id))).toHaveLength(1);
    expect(reads).not.toContain(assetsFileName(second.project.id));
    expect(reads).toContain(assetsFileName(first.project.id));
  });
});
