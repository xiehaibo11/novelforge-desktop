import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT, DEFAULT_PUBLISH_CONFIG } from '@shared/constants';
import { afterGeneration, chapterHold, priorHold } from '@shared/chapterIntegrity';
import type { ChapterItem, ChapterGenerateRequest } from '@shared/types';
import { parseChapterItem } from '../../src/main/ipc/validators/writer';
import { WriterService } from '../../src/main/services/writerService';
import { buildGeneratedChapterPatch } from '../../src/main/services/writer/generatedChapterPatch';
import { evaluateChapterQuality } from '../../src/main/services/publish/qualityGate';
import { PublishService } from '../../src/main/services/publishService';
import { StorageService } from '../../src/main/services/storageService';
import { pendingChapterIds } from '../../src/renderer/components/publishCenter/publishHelpers';
import { SAMPLE_CHAPTER, createConfiguredLlm } from './fixtures';

const dirs: string[] = [];
const original: ChapterItem = {
  ...SAMPLE_CHAPTER, title: '第1章：借来的灯', status: 'draft', content: '灯还在屋里。'.repeat(600),
};
const req: ChapterGenerateRequest = {
  chapter: original, project: DEFAULT_PROJECT, mode: 'expand', targetWords: 4000, characters: [], openForeshadows: [],
};
const segment = '他在檐下站了半晌。'.repeat(90);
const response = (content: string): Response => Response.json({ choices: [{ message: { content } }] });
async function freshStorage(): Promise<StorageService> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'nf-quality-'));
  dirs.push(dir);
  return new StorageService(dir);
}
afterEach(async () => {
  vi.unstubAllGlobals();
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('写后核对与未完稿保护', () => {
  it.each(['中断', '过短'])('重写到第二幕%s，不能用第一幕覆盖原文', async (reason) => {
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      if (++calls === 1) return response(segment);
      return reason === '中断' ? Response.json({ error: { message: '模拟中断' } }, { status: 503 }) : response('过短。');
    }));
    const writer = new WriterService(async () => createConfiguredLlm());
    await expect(writer.generateChapterText(req)).rejects.toThrow('原来的正文已保留');
    expect(() => buildGeneratedChapterPatch(req, { text: segment, addedChars: segment.length, warning: reason }, original))
      .toThrow('保留原来的正文');
  });

  it('空白章中断可保存已写部分，重启后也不得跳章、自动入选或直接发出', async () => {
    const storage = await freshStorage();
    const saved = await storage.saveChapters([{
      ...SAMPLE_CHAPTER, ...buildGeneratedChapterPatch(
        { ...req, chapter: SAMPLE_CHAPTER },
        { text: segment, addedChars: segment.length, warning: '模拟第二幕中断' }, SAMPLE_CHAPTER),
    }]);
    const [restored] = await new StorageService(storage.getDataDir()).getActiveChapters();
    expect(restored.content).toBe(segment);
    expect(parseChapterItem(restored)?.incompleteReason).toContain('中断');
    expect(priorHold(saved, 2)).toContain('第 1 章');
    expect(priorHold(saved, 1)).toBeNull();
    expect(pendingChapterIds(saved)).toEqual([]);
    const open = vi.fn(() => { throw new Error('不应打开平台'); });
    const pub = new PublishService(storage, open);
    const sent = await pub.publishChapters({ connector: 'fanqie', mode: 'publish', chapterIds: [restored.id], bypassQualityGate: true });
    expect(sent.succeeded).toBe(0);
    expect(sent.results[0].message).toContain('中断');
    expect(open).not.toHaveBeenCalled();
    const cleared = await storage.saveChapters([{ ...restored, content: original.content, incompleteReason: undefined }]);
    expect(chapterHold(cleared[0])).toBeNull();
    expect(pendingChapterIds(cleared)).toEqual([restored.id]);
  });

  it('长段原样重复要复读，连续短句和旧章不强行打回', () => {
    const gate = (text: string) => afterGeneration(original, 'expand', { text, addedChars: text.length }, text);
    expect(gate(`${segment}\n\n${segment}`).reviewReason).toContain('第 1、2 段');
    expect(gate('“走。”\n“走。”').reviewReason).toBeUndefined();
    expect(chapterHold(original)).toBeNull();
  });

  it('核对失败或仍有疑点，低 AI 评分也不能当作通过', () => {
    const gate = afterGeneration(original, 'expand', { text: segment, addedChars: segment.length, factCheckFailed: true }, segment);
    const draft = { ...original, ...gate, aiScore: 2 };
    expect(evaluateChapterQuality(draft, DEFAULT_PUBLISH_CONFIG).passed).toBe(false);
    expect(chapterHold({ ...original, factDoubts: [{ quote: '灯还在屋里', why: '待核' }] })).toContain('待核实');
    expect(chapterHold({ ...original, factDoubts: [{ quote: '旧句已改', why: '待核' }] })).toBeNull();
    const kept = afterGeneration(draft, 'continue', { text: segment, addedChars: segment.length }, segment);
    expect(kept.reviewReason).toBe(draft.reviewReason);
  });

  it('单段两千字不被多幕上限截成一千二百五十字，空核对回复不可算通过', async () => {
    const prompts: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      prompts.push(String(init?.body));
      return response(prompts.length === 1 ? segment : '{}');
    }));
    const writer = new WriterService(async () => createConfiguredLlm());
    const result = await writer.generateChapterText({ ...req, targetWords: 2000, chapter: SAMPLE_CHAPTER }, undefined, []);
    expect(prompts[0]).toContain('2000–2240');
    expect(result.factCheckFailed).toBe(true);
  });

  it('传入不存在的作品编号应拒绝清空，首本书仍完整', async () => {
    const storage = await freshStorage();
    await storage.loadWorkspace();
    await storage.saveChapters([original]);
    await expect(storage.resetProjectMemory('missing')).rejects.toThrow('未清空');
    expect((await storage.getActiveChapters())[0].content).toBe(original.content);
  });
});
