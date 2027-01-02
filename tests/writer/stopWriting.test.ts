import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChapterGenerateRequest, LlmConfig } from '@shared/types';
import { DEFAULT_PROJECT } from '@shared/constants';
import { WriterService } from '../../src/main/services/writerService';
import { createEmptyStoryLedger } from '../../src/main/services/writer/storyLedger';
import { SAMPLE_CHAPTER, createConfiguredLlm } from './fixtures';

afterEach(() => vi.unstubAllGlobals());

const config = async (): Promise<LlmConfig> => createConfiguredLlm();
const ACT = '他扶着石墙站稳。'.repeat(130);

/** 前 finished 次请求正常返回，再下一次卡住，直到被停止 */
function stubHangingFetch(finished: number): { readonly hung: Promise<void>; readonly calls: () => number } {
  let calls = 0;
  let markHung = (): void => undefined;
  const hung = new Promise<void>((resolve) => { markHung = resolve; });
  vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => {
    calls += 1;
    if (calls !== finished + 1) {
      return Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content: ACT } }] }), { status: 200 }));
    }
    return new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      markHung();
    });
  }));
  return { hung, calls: () => calls };
}

function expandRequest(content: string, extra: Partial<ChapterGenerateRequest> = {}): ChapterGenerateRequest {
  return { mode: 'expand', chapter: { ...SAMPLE_CHAPTER, content }, project: DEFAULT_PROJECT, characters: [], openForeshadows: [], targetWords: 4000, ...extra };
}

describe('写作途中点停止', () => {
  it('空白章保留已写完的几幕，不再请求大模型；停止后还能重新写', async () => {
    const net = stubHangingFetch(1);
    const writer = new WriterService(config);
    const job = writer.generateChapterText(expandRequest(''));
    await net.hung;
    writer.stopWriting();
    const res = await job;
    expect(res).toMatchObject({ text: ACT, segmentsGenerated: 1 });
    expect(res.warning).toContain('你点了停止');
    expect(net.calls()).toBe(2);
    expect((await writer.generateChapterText(expandRequest(''))).warning).toBeUndefined();
  });

  it('重写旧章、一幕没写完、还在拆分场时停止：都不交出正文，也不换成本地模板', async () => {
    const cases: ReadonlyArray<readonly [number, ChapterGenerateRequest]> = [
      [2, expandRequest('原来写好的整章。')],
      [0, expandRequest('')],
      [0, expandRequest('', { autoPlanBeats: true })],
    ];
    for (const [finished, req] of cases) {
      const net = stubHangingFetch(finished);
      const writer = new WriterService(config);
      const outcome = expect(writer.generateChapterText(req)).rejects.toThrow();
      await net.hung;
      writer.stopWriting();
      await outcome;
      expect(net.calls()).toBe(finished + 1);
    }
  });

  it('写完后在前文核对时停止，空白章保留正文并标为待核，重写旧章则保留原稿', async () => {
    for (const content of ['', '旧版正文。']) {
      const net = stubHangingFetch(1);
      const writer = new WriterService(config);
      const job = writer.generateChapterText(expandRequest(content, { targetWords: 1000 }), undefined, []);
      await net.hung;
      writer.stopWriting();
      if (content) await expect(job).rejects.toThrow('保留原来的正文');
      else await expect(job).resolves.toMatchObject({ text: ACT, factCheckFailed: true });
      expect(net.calls()).toBe(2);
    }
  });

  it('记账时停止：不留下本地粗略摘要', async () => {
    const net = stubHangingFetch(0);
    const writer = new WriterService(config);
    const outcome = expect(writer.extractChapterLedger({
      chapter: { ...SAMPLE_CHAPTER, content: ACT }, project: DEFAULT_PROJECT, characters: [], openForeshadows: [],
      currentLedger: createEmptyStoryLedger(),
    })).rejects.toThrow();
    await net.hung;
    writer.stopWriting();
    await outcome;
  });
});
