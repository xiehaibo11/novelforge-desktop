import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FUSION_WEIGHTS } from '@shared/constants';
import type { DeconstructedBook } from '@shared/types';
import { FusionService } from '../../src/main/services/fusionService';
import { buildDirectoryDigest } from '../../src/main/services/fusion/fusionGeneration';
import { findLeakedSourceTerms } from '../../src/main/services/fusion/sourceTerms';
import { createConfiguredLlm, localScaffold } from './fixtures';

const CHAPTER_NAMES = ['新书感言', '雷火馆', '神通骨', '次天品神通骨', '佛怒火莲', '神通前四境', '四大神通馆'];

async function shentongBook(): Promise<DeconstructedBook> {
  const local = await localScaffold.deconstructBook({
    book: { bookId: 'st', title: '神通者', author: '作者', category: '架空', tags: ['东方玄幻'], abstract: '' },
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
    const book = await shentongBook();
    // 回的是空对象：蓝图不采用并报错，不拿本地模板顶替；这里只核对发出去的提示词
    await expect(service.generateFusion(
      { sourceIds: [book.id], projectTitle: '', premise: '', styles: [], weights: DEFAULT_FUSION_WEIGHTS, sourceDrivenOnly: true },
      [book],
    )).rejects.toThrow('蓝图没有生成');
    const body = JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body)) as { messages: { content: string }[] };
    const prompt = body.messages.map((m) => m.content).join('\n');
    expect(prompt).toContain('章节目录脉络');
    expect(prompt).toContain('神通前四境');
    expect(prompt).not.toContain('新书感言');
    expect(prompt).toContain('题材方向：玄幻仙侠');
    expect(prompt).not.toContain('分别覆盖');
  });

  it('认得出照搬的章名，普通词不误报', () => {
    const src = [{ sourceChapters: ['元炁亭', '修炼曜日金炎幡', '骑着白虎的红衣女孩', '回家'].map((t, i) => ({ order: i, title: `第${i + 1}章 ${t}` })) }];
    expect(findLeakedSourceTerms('他在元炁亭放出曜日金炎幡，然后回家', src)).toEqual(['元炁亭', '曜日金炎幡']);
    expect(findLeakedSourceTerms('火漏亭滴下第七滴漏火', src)).toEqual([]);
  });

  it('细纲照搬参考书章名时点名重写一次；重写后仍有就提醒作者', async () => {
    const outline = (place: string): string =>
      JSON.stringify({
        logline: '少年守炉', worldRule: '开骨看火候', goldenFinger: '旧炉补残谱', protagonistCard: '陈烬：守炉学徒',
        goldenThreeChapters: [1, 2, 3].map((n) => ({ chapterNo: n, title: `守炉第${n}夜`, hook: `他进了${place}`, conflict: '有人堵门', payoff: '破局', memeLine: '记账' })),
      });
    const run = async (second: string): Promise<{ calls: number; hook: string; warning?: string }> => {
      const replies = [outline('四大神通馆'), second];
      const fetchMock = vi.fn(async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: replies.shift() ?? '{}' } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
      );
      vi.stubGlobal('fetch', fetchMock);
      const service = new FusionService(async () => createConfiguredLlm());
      const book = await shentongBook();
      const res = await service.generateFusion(
        { sourceIds: [book.id], projectTitle: '', premise: '', styles: [], weights: DEFAULT_FUSION_WEIGHTS, sourceDrivenOnly: true },
        [book],
      );
      return { calls: fetchMock.mock.calls.length, hook: res.goldenThreeChapters[0]?.hook ?? '', warning: res.warning };
    };
    const fixed = await run(outline('旧炉房'));
    expect(fixed).toMatchObject({ calls: 2, hook: '他进了旧炉房' });
    expect(fixed.warning).toBeUndefined();
    const stuck = await run('不是 JSON');
    expect(stuck.hook).toBe('他进了四大神通馆');
    expect(stuck.warning).toContain('四大神通馆');
  });
});
