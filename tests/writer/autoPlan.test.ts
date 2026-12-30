import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LlmConfig } from '@shared/types';
import { DEFAULT_PROJECT } from '@shared/constants';
import { isPlaceholderChapterTitle } from '@shared/chapterTitle';
import { parseChapterGenerateRequest } from '../../src/main/ipc/validators/writerGenerate';
import { parseNextChapterOutlineRequest } from '../../src/main/ipc/validators/writerPipeline';
import { WriterService } from '../../src/main/services/writerService';
import { createEmptyStoryLedger } from '../../src/main/services/writer/storyLedger';
import { buildNeighborContext, buildNextOutlineRequest, createPlaceholderChapter, mergePlannedOutline } from '../../src/renderer/components/writerStudio/writerStudioHelpers';
import { planBlankChapter } from '../../src/renderer/components/writerStudio/planBlankChapter';
import { SAMPLE_CHAPTER, createConfiguredLlm } from './fixtures';

afterEach(() => vi.unstubAllGlobals());

describe('空白章自动规划', () => {
  const blank = { ...createPlaceholderChapter(5), outlineHook: '电梯停在十三楼', content: '还没保存的几句' };

  it('补上标题和空着的细纲，作者写过的细纲、正文和章节身份都不动', () => {
    const merged = mergePlannedOutline(blank, {
      ...SAMPLE_CHAPTER, id: 'ai', chapterNo: 9, title: '第九章：十三楼没有人', outlineHook: 'AI 的钩子', outlineConflict: 'AI 的冲突', content: 'AI 正文',
    });
    expect(merged).toMatchObject({
      id: blank.id, chapterNo: 5, title: '第5章：十三楼没有人', outlineHook: '电梯停在十三楼', outlineConflict: 'AI 的冲突', content: '还没保存的几句',
    });
    expect(isPlaceholderChapterTitle(merged.title)).toBe(false);
  });

  it('套路章重新规划后，标题、细纲和金句都换成 AI 新写的', async () => {
    const template = { ...SAMPLE_CHAPTER, chapterNo: 5, title: '第5章：竞价台暗流涌动', content: '', outlineHook: '套路钩子', outlineConflict: '套路冲突', outlinePayoff: '套路爽点', memeLine: '套路金句' };
    const plan = { title: '第5章：末席不许开口', outlineHook: '新钩子', outlineConflict: '新冲突', outlinePayoff: '新爽点', memeLine: '新金句' };
    const noop = (): void => undefined;
    const ref = <T,>(current: T): { current: T } => ({ current });
    const planWith = (keep: boolean): ReturnType<typeof planBlankChapter> => planBlankChapter({
      api: { generateNextChapterOutline: async () => ({ ok: true, data: { chapter: { ...SAMPLE_CHAPTER, ...plan }, modeUsed: 'llm' } }) },
      project: DEFAULT_PROJECT, characters: [], foreshadows: [], premiseDraft: '', ledgerDraft: createEmptyStoryLedger(), useLlm: true, hasLlmConfigured: true,
      onNotify: noop, setGeneratingMode: noop, setGenWarning: noop, setWriterProgress: noop, isMountedRef: ref(true), projectIdRef: ref('p'),
      stopRequestedRef: ref(false), chaptersRef: ref([]), activeChapterIdRef: ref(null), persistChapterList: async () => true,
    } as unknown as Parameters<typeof planBlankChapter>[0], template, 4000, keep);
    expect(await planWith(false)).toMatchObject(plan);
    expect(await planWith(true)).toMatchObject({ title: plan.title, outlineHook: '套路钩子', memeLine: '套路金句' });
  });

  it('作者先填的细纲能通过校验并写进规划提示词', async () => {
    const req = parseNextChapterOutlineRequest(
      buildNextOutlineRequest({
        chapterNo: 5, priorChapters: [], project: DEFAULT_PROJECT, premise: '', characters: [], foreshadows: [],
        storyLedger: createEmptyStoryLedger(), draftOutline: blank, useLlm: true,
      }),
    );
    if (!req) throw new Error('请求没通过校验');
    let prompt = '';
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      prompt = String(init.body);
      return new Response(JSON.stringify({ choices: [{ message: { content: '{"title":"十三楼没有人"}' } }] }), { status: 200 });
    }));
    const config = async (): Promise<LlmConfig> => createConfiguredLlm();
    const res = await new WriterService(config).generateNextChapterOutline(req);
    expect(res.modeUsed).toBe('llm');
    expect(prompt).toContain('作者已经定好的本章细纲');
    expect(prompt).toContain('电梯停在十三楼');
  });
});

describe('前后章对得上', () => {
  const prev = { ...SAMPLE_CHAPTER, chapterSummary: '林默弄瘫大阵，被押进地牢。', content: `${'前文。'.repeat(400)}铁门在他身后合上。` };
  const current = { ...SAMPLE_CHAPTER, id: 'c2', chapterNo: 2, title: '第2章：地牢里的第二份口供' };
  const next = { ...SAMPLE_CHAPTER, id: 'c3', chapterNo: 3, title: '第3章：掌门夜访', outlineHook: '掌门提着灯进了地牢' };

  it('下一章没定标题时不给提示，首章没有上一章', () => {
    expect(buildNeighborContext([current, createPlaceholderChapter(3)], 'c2')).toEqual({});
    expect(buildNeighborContext([prev, current], 'c2').nextChapterOutline).toBeUndefined();
    // 标题撞车的空章是套路细纲，不给；同名但已经写了正文的照给
    const again = { ...next, id: 'c9', chapterNo: 9 };
    expect(buildNeighborContext([current, { ...next, content: '' }, again], 'c2').nextChapterOutline).toBeUndefined();
    expect(buildNeighborContext([current, { ...next, content: '写了' }, again], 'c2').nextChapterOutline).toContain('掌门夜访');
  });

  it('拆分场和每一幕正文都拿到上章实际剧情、下章细纲和核对规则', async () => {
    const prompts: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      prompts.push(String(init.body));
      return new Response(JSON.stringify({ choices: [{ message: { content: '他扶着石墙站稳。'.repeat(150) } }] }), { status: 200 });
    }));
    const req = parseChapterGenerateRequest({
      mode: 'expand', chapter: current, project: DEFAULT_PROJECT, characters: [], openForeshadows: [], autoPlanBeats: true,
      ...buildNeighborContext([prev, current, next], 'c2'), targetWords: 4000, useLlm: true,
    });
    if (!req) throw new Error('请求没通过校验');
    const config = async (): Promise<LlmConfig> => createConfiguredLlm();
    await new WriterService(config).generateChapterText(req);
    expect(prompts.length).toBeGreaterThanOrEqual(5);
    for (const p of prompts) {
      expect(p).toContain('被押进地牢');
      expect(p).toContain('铁门在他身后合上');
      expect(p).toContain('掌门提着灯进了地牢');
      expect(p).toContain('以写出来的为准');
    }
    expect(prompts[4]).toContain('顺着「下一章已定细纲」');
  });

  it('自动写下一章时大模型没写成就报错，不拿本地模板顶替；手动写仍可回退', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":{"message":"额度用完"}}', { status: 400 })));
    const config = async (): Promise<LlmConfig> => createConfiguredLlm();
    const writer = new WriterService(config);
    const raw = { mode: 'expand', chapter: current, project: DEFAULT_PROJECT, characters: [], openForeshadows: [], targetWords: 4000, useLlm: true };
    const auto = parseChapterGenerateRequest({ ...raw, requireLlm: true });
    const manual = parseChapterGenerateRequest(raw);
    if (!auto || !manual) throw new Error('请求没通过校验');
    await expect(writer.generateChapterText(auto)).rejects.toThrow('没有写入任何内容');
    expect((await writer.generateChapterText(manual)).modeUsed).toBe('local');
  });
});
