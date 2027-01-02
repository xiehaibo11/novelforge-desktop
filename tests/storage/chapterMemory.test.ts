import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { StorageService } from '../../src/main/services/storageService';
import { invalidateInheritedSummary, reconcileChapterEvents } from '@shared/chapterMemory';
import type { ChapterItem, StoryLedger, StoryLedgerEvent } from '@shared/types';
import { createEmptyStoryLedger } from '../../src/main/services/writer/storyLedger';
import { SAMPLE_CHAPTER } from '../writer/fixtures';

const dirList: string[] = [];
afterEach(async () => {
  await Promise.all(dirList.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

const chapters: ChapterItem[] = [1, 2, 3].map((n) => ({
  ...SAMPLE_CHAPTER, id: `story-${n}`, chapterNo: n, title: `第${n}章：来信${n}`,
  chapterSummary: `旧摘要${n}`, content: `旧正文${n}`, aiScore: 69,
}));
const events: StoryLedgerEvent[] = chapters.map((c) => ({
  chapterNo: c.chapterNo, title: c.title, summary: c.chapterSummary ?? '', location: '信局', keyChanges: ['已寄出'],
}));
const ledger: StoryLedger = { ...createEmptyStoryLedger(), chapterEvents: events, irreversibleFacts: ['另一章的旧信已经寄出'] };

async function seed(): Promise<StorageService> {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'nf-chapter-memory-'));
  dirList.push(temp);
  const store = new StorageService(temp);
  await store.saveChapters(chapters);
  await store.saveStoryLedger(ledger);
  return store;
}

describe('按正文版本保留记忆', () => {
  it('作者改稿后，编辑器、整表保存和重开书库一致清掉失效摘要与同章事件', async () => {
    const store = await seed();
    const edit = { ...chapters[1], content: '这封信没有寄出' };
    expect(invalidateInheritedSummary(chapters[1], edit).chapterSummary).toBeUndefined();
    const saved = await store.saveChapters([chapters[0], edit, chapters[2]]);
    expect(saved[1].chapterSummary).toBeUndefined();
    expect(saved[1].aiScore).toBeUndefined();
    const read = await new StorageService(store.getDataDir()).loadWorkspace();
    expect(read.chapters[1].content).toBe(edit.content);
    expect(read.storyLedger.chapterEvents).toEqual([events[0], events[2]]);
    expect(read.storyLedger.irreversibleFacts).toEqual(ledger.irreversibleFacts);
  });

  it('后台逐章精修或换回原文，均须重新记账，不能清掉原文和新打分', async () => {
    const store = await seed();
    const id = await store.getActiveProjectId();
    const ch = await store.updateChapter(id, chapters[1].id, (old) => ({
      content: '精修正文', aiScore: 17, otherVersion: { content: old.content, polishedAt: 'now' }, updatedAt: 'now',
    }));
    expect(ch).toMatchObject({ aiScore: 17, otherVersion: { content: chapters[1].content } });
    expect(ch?.chapterSummary).toBeUndefined();
    expect((await store.loadWorkspace()).storyLedger.chapterEvents).toEqual([events[0], events[2]]);
    await store.updateChapter(id, chapters[1].id, () => ({ chapterSummary: '精修后同步' }));
    await store.saveStoryLedger({ ...ledger, chapterEvents: [{ ...events[1], summary: '精修后同步' }] });
    const swapped = await store.updateChapter(id, chapters[1].id, () => ({ content: chapters[1].content }));
    expect(swapped?.chapterSummary).toBeUndefined();
    expect((await store.loadWorkspace()).storyLedger.chapterEvents).toEqual([]);
  });

  it('正文连同新摘要一并提交，保留新摘要与对应新事件，丢弃不同步的旧事件', async () => {
    const store = await seed();
    const next = { ...chapters[0], content: '新稿', chapterSummary: '新摘要' };
    const refreshed = { ...events[0], summary: '新摘要' };
    await store.saveStoryLedger({ ...ledger, chapterEvents: [refreshed, ...events.slice(1)] });
    const saved = await store.saveChapters([next, chapters[1], chapters[2]]);
    expect(saved[0].chapterSummary).toBe('新摘要');
    expect((await store.loadWorkspace()).storyLedger.chapterEvents[0]).toEqual(refreshed);
    await store.updateChapter(await store.getActiveProjectId(), next.id, () => ({
      content: '另一稿', chapterSummary: '另一份新摘要',
    }));
    const check = await store.loadWorkspace();
    expect(check.chapters[0].chapterSummary).toBe('另一份新摘要');
    expect(check.storyLedger.chapterEvents).toEqual([events[1], events[2]]);
  });

  it('仅修改发布状态不触发重算，删除时按 ID 追随其他章节重新编号', async () => {
    const store = await seed();
    const unchanged = chapters.map((ch) => ({ ...ch, updatedAt: 'T2', publishStatus: 'published' as const }));
    expect(reconcileChapterEvents(ledger, chapters, unchanged)).toBe(ledger);
    const saved = await store.saveChapters(unchanged);
    expect(saved.map((c) => c.chapterSummary)).toEqual(chapters.map((c) => c.chapterSummary));
    await store.saveChapters(saved.slice(1));
    expect((await store.loadWorkspace()).storyLedger.chapterEvents.map((ev) => [ev.chapterNo, ev.summary]))
      .toEqual([[1, '旧摘要2'], [2, '旧摘要3']]);
  });
});
