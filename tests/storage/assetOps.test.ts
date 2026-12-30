import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { ChapterItem, DramaEpisode } from '@shared/types';
import { StorageService } from '../../src/main/services/storageService';

function chapter(id: string, no: number, content = ''): ChapterItem {
  return {
    id,
    chapterNo: no,
    title: `第${no}章：${id}`,
    outlineHook: '',
    outlineConflict: '',
    outlinePayoff: '',
    memeLine: '',
    content,
    status: content ? 'draft' : 'outline',
    updatedAt: '2026-12-16T00:00:00.000Z',
  };
}

function episode(id: string, projectId: string): DramaEpisode {
  return { id, projectId, title: `分集${id}`, hookLine: '', shots: [] } as unknown as DramaEpisode;
}

describe('章节与分集的项目归属（B9 / B11 / E2 / E8）', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  async function newStorage(): Promise<StorageService> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-assets-'));
    tempDirs.push(dir);
    return new StorageService(dir);
  }

  it('B9：目标作品不存在时保存接口报错，不再静默成功', async () => {
    const storage = await newStorage();
    await storage.createProject({ title: '《书A》' });
    await expect(storage.saveChapters([chapter('c1', 1)], 'proj-missing')).rejects.toThrow('目标作品不存在');
    await expect(storage.saveDramaEpisodes([], 'proj-missing')).rejects.toThrow('目标作品不存在');
    await expect(storage.upsertDramaEpisode(episode('e1', 'proj-missing'))).rejects.toThrow('目标作品不存在');
  });

  it('B11：updateChapter 只改指定章节，并保留其他章节', async () => {
    const storage = await newStorage();
    const a = await storage.createProject({ title: '《书A》' });
    await storage.saveChapters([chapter('c1', 1, '第一章正文'), chapter('c2', 2)], a.project.id);

    const updated = await storage.updateChapter(a.project.id, 'c2', () => ({ content: '新写的正文', status: 'draft' }));

    expect(updated?.content).toBe('新写的正文');
    const chapters = await storage.getActiveChapters(a.project.id);
    expect(chapters.find((c) => c.id === 'c1')?.content).toBe('第一章正文');
    expect(chapters.find((c) => c.id === 'c2')?.content).toBe('新写的正文');
  });

  it('B11：并发的两次 updateChapter 互不丢失更新', async () => {
    const storage = await newStorage();
    const a = await storage.createProject({ title: '《书A》' });
    await storage.saveChapters([chapter('c1', 1), chapter('c2', 2)], a.project.id);

    await Promise.all([
      storage.updateChapter(a.project.id, 'c1', () => ({ content: 'ONE' })),
      storage.updateChapter(a.project.id, 'c2', () => ({ content: 'TWO' })),
    ]);

    const chapters = await storage.getActiveChapters(a.project.id);
    expect(chapters.map((c) => c.content)).toEqual(['ONE', 'TWO']);
  });

  it('正文改了，旧的 AI 味分数作废；同时存了新分数或只改标题的保留', async () => {
    const storage = await newStorage();
    const a = await storage.createProject({ title: '《书A》' });
    const scored = (id: string, no: number): ChapterItem => ({ ...chapter(id, no, '旧正文'), aiScore: 40 });
    await storage.saveChapters([scored('c1', 1), scored('c2', 2), scored('c3', 3), scored('c4', 4)], a.project.id);

    await storage.updateChapter(a.project.id, 'c1', () => ({ content: '重写的正文' }));
    const [c1, c2, c3, c4] = await storage.getActiveChapters(a.project.id);
    const saved = await storage.saveChapters(
      [c1, { ...c2, content: '手改的正文' }, { ...c3, content: '去味后的正文', aiScore: 20 }, { ...c4, title: '新标题' }],
      a.project.id,
    );
    expect(saved.map((c) => c.aiScore)).toEqual([undefined, undefined, 20, 40]);
  });

  it('B11：章节不存在时返回 null 且不写入', async () => {
    const storage = await newStorage();
    const a = await storage.createProject({ title: '《书A》' });
    await storage.saveChapters([chapter('c1', 1)], a.project.id);
    const result = await storage.updateChapter(a.project.id, 'no-such', () => ({ content: 'x' }));
    expect(result).toBeNull();
    expect((await storage.getActiveChapters(a.project.id)).map((c) => c.content)).toEqual(['']);
  });

  it('E2：保存分集时丢弃属于其他书的记录，不会把 A 的分集写进 B', async () => {
    const storage = await newStorage();
    const a = await storage.createProject({ title: '《书A》' });
    const b = await storage.createProject({ title: '《书B》' });

    const saved = await storage.saveDramaEpisodes(
      [episode('ea', a.project.id), episode('eb', b.project.id)],
      b.project.id,
    );

    expect(saved.map((e) => e.id)).toEqual(['eb']);
    expect((await storage.getDramaEpisodes(b.project.id)).map((e) => e.id)).toEqual(['eb']);
    expect(await storage.getDramaEpisodes(a.project.id)).toEqual([]);
  });

  it('E8：分集超过 30 条时不再静默丢弃，全部保留', async () => {
    const storage = await newStorage();
    const a = await storage.createProject({ title: '《书A》' });
    const many = Array.from({ length: 35 }, (_, i) => episode(`e${i}`, a.project.id));

    const saved = await storage.saveDramaEpisodes(many, a.project.id);
    expect(saved).toHaveLength(35);
    expect(await storage.getDramaEpisodes(a.project.id)).toHaveLength(35);

    await storage.upsertDramaEpisode(episode('e-new', a.project.id));
    expect(await storage.getDramaEpisodes(a.project.id)).toHaveLength(36);
  });
});
