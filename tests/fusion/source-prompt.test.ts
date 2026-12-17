import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FUSION_WEIGHTS } from '@shared/constants';
import type { DeconstructedBook } from '@shared/types';
import { FusionService } from '../../src/main/services/fusionService';
import { buildDirectoryDigest } from '../../src/main/services/fusion/fusionGeneration';
import { createConfiguredLlm } from './fixtures';

const CHAPTER_NAMES = ['新书感言', '雷火馆', '神通骨', '次天品神通骨', '佛怒火莲', '神通前四境', '四大神通馆'];

async function shentongBook(service: FusionService): Promise<DeconstructedBook> {
  const local = await service.deconstructBook({
    book: { bookId: 'st', title: '神通者', author: '作者', category: '架空', tags: ['东方玄幻'], abstract: '' },
    useLlm: false,
  });
  return { ...local, sourceChapters: CHAPTER_NAMES.map((name, i) => ({ order: i, title: `第${i}章 ${name}` })) };
}

describe('拆书融书：书名要从所选拆书内容来', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('目录摘要去掉章号和感言类章节；长目录前 30 章全给、后面均匀抽样到 60 条', () => {
    expect(buildDirectoryDigest({ sourceChapters: CHAPTER_NAMES.map((name, i) => ({ order: i, title: `第${i}章 ${name}` })) })).toBe(
      '雷火馆、神通骨、次天品神通骨、佛怒火莲、神通前四境、四大神通馆',
    );
    const long = Array.from({ length: 268 }, (_, i) => ({ order: i, title: `第${i + 1}章 章名${i + 1}` }));
    const digest = buildDirectoryDigest({ sourceChapters: long }).split('、');
    expect(digest).toHaveLength(60);
    expect(digest[29]).toBe('章名30');
    expect(digest[59]).not.toBe('章名60');
  });

  it('提示词带上参考书目录与中文题材名，不再强塞固定书名句式', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: '{}' } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const service = new FusionService(async () => createConfiguredLlm());
    const book = await shentongBook(service);
    await service.generateFusion(
      { sourceIds: [book.id], projectTitle: '', premise: '', styles: [], weights: DEFAULT_FUSION_WEIGHTS, useLlm: true, sourceDrivenOnly: true },
      [book],
    );
    const body = JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body)) as { messages: { content: string }[] };
    const prompt = body.messages.map((m) => m.content).join('\n');
    expect(prompt).toContain('章节目录脉络');
    expect(prompt).toContain('神通前四境');
    expect(prompt).not.toContain('新书感言');
    expect(prompt).toContain('题材方向：玄幻仙侠');
    expect(prompt).not.toContain('分别覆盖');
  });
});
