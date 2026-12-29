import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LlmConfig } from '@shared/types';
import { DEFAULT_PROJECT } from '@shared/constants';
import { isPlaceholderChapterTitle } from '@shared/chapterTitle';
import { parseChapterGenerateRequest } from '../../src/main/ipc/validators/writerGenerate';
import { parseNextChapterOutlineRequest } from '../../src/main/ipc/validators/writerPipeline';
import { DeAiService } from '../../src/main/services/deAiService';
import { WriterService } from '../../src/main/services/writerService';
import { createEmptyStoryLedger } from '../../src/main/services/writer/storyLedger';
import { buildNeighborContext, buildNextOutlineRequest, createPlaceholderChapter, mergePlannedOutline } from '../../src/renderer/components/writerStudio/writerStudioHelpers';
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
    const res = await new WriterService(config, new DeAiService(config)).generateNextChapterOutline(req);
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
    await new WriterService(config, new DeAiService(config)).generateChapterText(req);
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
    const writer = new WriterService(config, new DeAiService(config));
    const raw = { mode: 'expand', chapter: current, project: DEFAULT_PROJECT, characters: [], openForeshadows: [], targetWords: 4000, useLlm: true };
    const auto = parseChapterGenerateRequest({ ...raw, requireLlm: true });
    const manual = parseChapterGenerateRequest(raw);
    if (!auto || !manual) throw new Error('请求没通过校验');
    await expect(writer.generateChapterText(auto)).rejects.toThrow('没有写入任何内容');
    expect((await writer.generateChapterText(manual)).modeUsed).toBe('local');
  });
});
