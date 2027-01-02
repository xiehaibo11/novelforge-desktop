import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { polishedUnderDraft, polishSkipReason } from '@shared/chapterPolish';
import { openFactDoubts } from '@shared/factDoubts';
import type { ChapterItem } from '@shared/types';
import { parseChapterItem } from '../../src/main/ipc/validators/writer';
import { polishChapter, swapPolishedChapter } from '../../src/main/services/deAi/polishChapter';
import { DeAiService } from '../../src/main/services/deAiService';
import { StorageService } from '../../src/main/services/storageService';
import { diffByLine } from '../../src/renderer/components/deAiLab/deAiLabFormat';
import { createConfiguredLlm, stubAi, verdict } from './fixtures';

const LINES = [
  '他绕过瓦罐，停在碎药铺前，眼神中闪过一丝冷意。',
  '老汉往锅里天水，说：“客官，馄屯刚下锅，您先坐下等一会儿。”',
  '夜色深了，他回家睡觉。',
];
const ORIGINAL = LINES.join('\n');
const FIXED = [
  '他绕过瓦罐，停在碎药铺前，把手揣进了袖子。',
  '老汉往锅里添水，说：“客官，馄饨刚下锅，您先坐下等一会儿。”',
  '夜色深了，他推开家门，桌上多了一封没署名的信。',
];

const chapter = (id: string, patch: Partial<ChapterItem> = {}): ChapterItem => ({
  id, chapterNo: 1, title: `第1章：${id}`, outlineHook: '', outlineConflict: '', outlinePayoff: '', memeLine: '',
  content: ORIGINAL, status: 'draft', updatedAt: '2026-12-30T00:00:00.000Z', ...patch,
});

const goodAnswers = {
  detect: (prompt = '') => prompt.includes('前后打架') ? JSON.stringify({ conflicts: [] }) : verdict(52, [{ n: 1 }]),
  proofread: () => JSON.stringify({ slips: [
    { n: 2, reason: '错别字', fix: '天水改添水，馄屯改馄饨' },
    { n: 3, reason: '收尾平淡', fix: '留个悬念' },
    { n: 99, reason: '编号不存在', fix: '忽略' },
  ] }),
  rewrite: () => FIXED.map((line, i) => `[[${i + 1}]]\n${line}`).join('\n\n'),
  recheck: () => verdict(24),
};

describe('发布中心一键精修', () => {
  const dirs: string[] = [];
  afterEach(async () => {
    vi.unstubAllGlobals();
    for (const dir of dirs.splice(0)) await fs.rm(dir, { recursive: true, force: true });
  });

  async function setup(chapters: ChapterItem[]): Promise<{ storage: StorageService; deAi: DeAiService; projectId: string }> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-polish-'));
    dirs.push(dir);
    const storage = new StorageService(dir, { isAvailable: () => true, encrypt: (text) => text, decrypt: (text) => text });
    const projectId = await storage.getActiveProjectId();
    await storage.saveSettings({ ...(await storage.getSettings()), llm: createConfiguredLlm() });
    await storage.saveChapters(chapters, projectId);
    return { storage, deAi: new DeAiService(async () => createConfiguredLlm()), projectId };
  }

  it('AI 味、错字、收尾一起改并存回，原文留底，可以来回换', async () => {
    const { storage, deAi, projectId } = await setup([chapter('c1'), chapter('c2')]);
    const prompts = stubAi(goodAnswers);
    const result = await polishChapter(storage, deAi, projectId, 'c1');
    expect(result).toMatchObject({ beforeScore: 52, afterScore: 24, changedCount: 3, keptCount: 0 });

    const rewritePrompt = prompts.find((p) => p.step === 'rewrite')?.prompt ?? '';
    expect(rewritePrompt).toContain('天水改添水');
    expect(rewritePrompt).not.toContain('编号不存在');
    // 教程要进校改和改写两步
    expect(prompts.filter((p) => p.prompt.includes('番茄作家课堂')).map((p) => p.step)).toEqual(['proofread', 'rewrite']);

    const [c1, c2] = await storage.getActiveChapters(projectId);
    // 台词里的错字也改过来了
    expect(c1).toMatchObject({ content: FIXED.join('\n'), aiScore: 24, status: 'polished', otherVersion: { content: ORIGINAL, aiScore: 52 } });
    expect(c2.content).toBe(ORIGINAL);
    expect(polishSkipReason(c1)).toContain('已经精修过');
    expect(polishSkipReason({ ...c1, updatedAt: 'later' })).toBeNull();
    // 记账、标记发布不改正文：仍算精修过，不会重修一遍把原文底稿顶掉；改了正文才算没修过
    const noted = await storage.updateChapter(projectId, 'c1', () => ({ chapterSummary: '摘要', updatedAt: 'later' }));
    expect(noted && polishSkipReason(noted)).toContain('已经精修过');
    const [resaved] = await storage.saveChapters([{ ...c1, updatedAt: 'later still' }, c2], projectId);
    expect(polishSkipReason(resaved)).toContain('已经精修过');
    const [edited] = await storage.saveChapters([{ ...c1, content: '作者又改了', updatedAt: 'edit' }, c2], projectId);
    expect(polishSkipReason(edited)).toBeNull();
    await storage.saveChapters([c1, c2], projectId);
    expect(diffByLine(ORIGINAL, c1.content)?.length).toBe(6);
    // 渲染层整表保存时底稿不能丢
    expect(parseChapterItem(c1)?.otherVersion).toEqual(c1.otherVersion);

    const back = await swapPolishedChapter(storage, projectId, 'c1');
    expect(back).toMatchObject({ content: ORIGINAL, aiScore: 52, otherVersion: { content: FIXED.join('\n'), aiScore: 24 } });
    expect(polishSkipReason(back)).toBeNull();
    const again = await swapPolishedChapter(storage, projectId, 'c1');
    expect(again.content).toBe(FIXED.join('\n'));
    expect(polishSkipReason(again)).toContain('已经精修过');
  });

  it('和前文核对没查成时照样精修，但要说一声', async () => {
    const { storage, deAi, projectId } = await setup([chapter('c1'), chapter('c2')]);
    stubAi({ ...goodAnswers, detect: (prompt) => (prompt.includes('前后打架') ? '额度用完了' : goodAnswers.detect()) });
    expect(await polishChapter(storage, deAi, projectId, 'c2')).toMatchObject({ changedCount: 3, factFixes: [], factCheckFailed: true });
    stubAi(goodAnswers);
    expect((await polishChapter(storage, deAi, projectId, 'c1')).factCheckFailed).toBe(false);
  });

  it('前后对不上又不敢改的，记在章节上；那句后来被润色了，提醒跟着新句子走', async () => {
    const { storage, deAi, projectId } = await setup([chapter('c1')]);
    stubAi({ ...goodAnswers, detect: (prompt) => {
      if (prompt.includes('逐条判断')) return JSON.stringify({ fix: [], ask: [1] });
      if (!prompt.includes('前后打架')) return goodAnswers.detect();
      const n = Number(/\[(\d+)\] 夜色深了/.exec(prompt)?.[1]);
      return JSON.stringify({ conflicts: [{ n, before: '停在碎药铺前', why: '人还在药铺', from: '回家睡觉', to: '回药铺睡觉' }] });
    } });
    const { chapter: polished, factFixes } = await polishChapter(storage, deAi, projectId, 'c1');
    expect(factFixes).toEqual([]);
    expect(polished.factDoubts).toEqual([{ quote: FIXED[2], why: '人还在药铺' }]);
    expect(openFactDoubts(polished)).toHaveLength(1);
  });

  it('台词除了错字一字不动', async () => {
    const { storage, deAi, projectId } = await setup([chapter('c1')]);
    stubAi({ ...goodAnswers, rewrite: () => '[[2]]\n老汉往锅里添水，说：“这位爷，馄饨马上就好，坐吧。”' });
    await polishChapter(storage, deAi, projectId, 'c1');
    expect((await storage.getActiveChapters(projectId))[0].content.split('\n')[1]).toBe('老汉往锅里添水，说：“客官，馄屯刚下锅，您先坐下等一会儿。”');
  });

  it('精修期间作者改了正文，保留作者的版本', async () => {
    const { storage, deAi, projectId } = await setup([chapter('c1')]);
    const save = { done: Promise.resolve<unknown>(null) };
    stubAi({ ...goodAnswers, rewrite: () => {
      save.done = storage.updateChapter(projectId, 'c1', () => ({ content: '作者手改的正文' }));
      return goodAnswers.rewrite();
    } });
    await expect(polishChapter(storage, deAi, projectId, 'c1')).rejects.toThrow('保留了你的版本');
    await save.done;
    const [c1] = await storage.getActiveChapters(projectId);
    expect(c1.content).toBe('作者手改的正文');
    expect(c1.otherVersion).toBeUndefined();
  });

  it('已发布、没正文、别的书的章都不碰；校改回复坏了就报错', async () => {
    const { storage, deAi, projectId } = await setup([chapter('pub', { publishStatus: 'published' }), chapter('blank', { content: '' }), chapter('c3')]);
    const prompts = stubAi({ ...goodAnswers, proofread: () => '{"slips":"没有"}' });
    await expect(polishChapter(storage, deAi, projectId, 'pub')).rejects.toThrow('已经发布');
    await expect(polishChapter(storage, deAi, projectId, 'blank')).rejects.toThrow('还没有正文');
    await expect(polishChapter(storage, deAi, 'other-book', 'c3')).rejects.toThrow('可能已经换了作品');
    expect(prompts).toHaveLength(0);
    await expect(polishChapter(storage, deAi, projectId, 'c3')).rejects.toThrow('原文没有改动');
    expect((await storage.getActiveChapters(projectId))[2].content).toBe(ORIGINAL);
  });

  it('编辑框里有没保存的改动时，不拿精修版盖掉', () => {
    const before = chapter('c1');
    const after = chapter('c1', { content: FIXED.join('\n'), otherVersion: { content: ORIGINAL, polishedAt: 'now' } });
    expect(polishedUnderDraft(before, after, '改到一半的正文')).toBe(true);
    expect(polishedUnderDraft(before, after, ORIGINAL)).toBe(false);
    expect(polishedUnderDraft(before, { ...before, content: 'AI 写完的正文' }, '写到一半')).toBe(false);
    // 只是记账让精修时间跟着变了，不算又精修一次
    expect(polishedUnderDraft(after, { ...after, otherVersion: { content: ORIGINAL, polishedAt: 'later' } }, '改到一半的正文')).toBe(false);
  });
});
