import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT } from '@shared/constants';
import { WriterService } from '../../src/main/services/writerService';
import { cleanChapterChunk } from '../../src/main/services/writer/actRelay';
import { createConfiguredLlm, SAMPLE_CHAPTER, SAMPLE_CHARACTERS, SAMPLE_FORESHADOWS } from './fixtures';

function jsonReply(content: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('写作服务修复回归（A6 / A11 / A12）', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('A6: 目标 2200–2999 字时三幕按 0.34/0.38/0.28 分配，首幕配额约 34% 不拉爆', async () => {
    const writer = new WriterService(async () => createConfiguredLlm());
    const prompts: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as { messages?: Array<{ role: string; content: string }> };
        prompts.push(body.messages?.find((m) => m.role === 'user')?.content ?? '');
        return jsonReply('第一幕场景展开。'.repeat(60));
      }),
    );

    await writer.generateChapterText({
      mode: 'expand',
      chapter: SAMPLE_CHAPTER,
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      targetWords: 2500,
    });

    // 2500 字目标三幕模式（0.34 + 0.38 + 0.28 = 1.00）：首幕配额约 850 字，不再被 ratio=1 拉爆至 1250 字
    expect(prompts).toHaveLength(3);
    const match = /严格控制在 (\d+)–(\d+) 个中文字符/.exec(prompts[0] ?? '');
    expect(match).not.toBeNull();
    expect(Number(match?.[1])).toBe(850);
  });

  it('写最后一幕时看得到第一幕全文，不会重复报信、前后改口', async () => {
    const writer = new WriterService(async () => createConfiguredLlm());
    const prompts: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as { messages?: Array<{ role: string; content: string }> };
        prompts.push(body.messages?.find((m) => m.role === 'user')?.content ?? '');
        const filler = '场景展开。'.repeat(100);
        return jsonReply(prompts.length === 1 ? `${filler}新规明天才下发。${filler}` : filler.repeat(2));
      }),
    );
    await writer.generateChapterText({
      mode: 'expand', chapter: { ...SAMPLE_CHAPTER, content: '' }, project: DEFAULT_PROJECT, characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS, targetWords: 4000,
    });
    expect(prompts.length).toBeGreaterThanOrEqual(4);
    expect(prompts[3]).toContain('新规明天才下发');
  });

  it('A16: 第 2 章起首幕要求紧接上章结尾，不复述上章、不重新介绍主角', async () => {
    const writer = new WriterService(async () => createConfiguredLlm());
    const prompts: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as { messages?: Array<{ role: string; content: string }> };
        prompts.push(body.messages?.find((m) => m.role === 'user')?.content ?? '');
        return jsonReply('场景展开。'.repeat(120));
      }),
    );
    await writer.generateChapterText({
      mode: 'expand',
      chapter: { ...SAMPLE_CHAPTER, chapterNo: 2, content: '' },
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      previousChapterSummary: '第1章 退婚\n上章结尾：他推开柴房门，红棺赫然在目。',
      targetWords: 2500,
    });
    expect(prompts[0]).toContain('紧接上一章结尾');
    expect(prompts[0]).toContain('红棺赫然在目');
  });

  it('A11: 超长章精修下半章失败时保留上半章精修结果，只回退下半段并给出 warning', async () => {
    const writer = new WriterService(async () => createConfiguredLlm());
    let callIdx = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        const idx = callIdx;
        callIdx += 1;
        if (idx === 0) {
          return jsonReply('REVISED_FIRST_HALF 上半章精修完成。'.repeat(100));
        }
        return new Response(JSON.stringify({ error: { message: 'upstream boom' } }), { status: 500 });
      }),
    );
    const paragraphs = Array.from({ length: 90 }, (_, i) => `第${i}段原始正文，这里是足够长的测试段落内容。`.repeat(4));
    const content = paragraphs.join('\n\n');
    const out = await writer.reviseChapterByReview({
      chapter: { ...SAMPLE_CHAPTER, chapterNo: 3, content, status: 'draft' },
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      issues: [],
      targetWords: 4000,
    });

    expect(out.revisedContent).toContain('REVISED_FIRST_HALF');
    expect(out.revisedContent).toContain(paragraphs[89]);
    expect(out.warning).toBeTruthy();
  });

  it('A13: 精修稿两次都写短（截断或删稿）就报错，不返回残稿', async () => {
    const writer = new WriterService(async () => createConfiguredLlm());
    vi.stubGlobal('fetch', vi.fn(async () => jsonReply('他推开门，看了一眼。'.repeat(150))));
    const content = '他推开院门，把背篓搁在石阶上，抬头看了眼天色，转身去井边打水。\n'.repeat(130);
    const revise = writer.reviseChapterByReview({
      chapter: { ...SAMPLE_CHAPTER, chapterNo: 3, content, status: 'draft' },
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      issues: [],
      targetWords: 4000,
    });
    await expect(revise).rejects.toThrow('正文没有改动');
  });

  it('A14: 精修稿第一次写短会重试一次，重试够字数就采用大模型精修稿', async () => {
    const writer = new WriterService(async () => createConfiguredLlm());
    const full = '他把剑横在膝上，盯着门外的雨看了很久，才慢慢站起身来走出去。\n'.repeat(140);
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1;
      return jsonReply(calls === 1 ? '他推开门，看了一眼。'.repeat(150) : full);
    }));
    const out = await writer.reviseChapterByReview({
      chapter: { ...SAMPLE_CHAPTER, chapterNo: 3, content: '他推开院门，把背篓搁在石阶上，抬头看了眼天色，转身去井边打水。\n'.repeat(130), status: 'draft' },
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      issues: [],
      targetWords: 4000,
    });
    expect(calls).toBe(2);
    expect(out.revisedContent.replace(/\s+/g, '').length).toBeGreaterThanOrEqual(4000);
  });

  it('A15: 四幕写完不够 4000 字会继续补字，直到达到单章目标（最多补两轮）', async () => {
    const writer = new WriterService(async () => createConfiguredLlm());
    // 每次只回约 700 字：四幕约 2800 字，旧逻辑补一轮停在约 3500 字
    vi.stubGlobal('fetch', vi.fn(async () => jsonReply('他握紧刀柄，雨水顺着屋檐砸在青石板上，远处又滚过一声闷雷。'.repeat(25))));
    const out = await writer.generateChapterText({
      mode: 'expand',
      chapter: SAMPLE_CHAPTER,
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      targetWords: 4000,
    });
    expect(out.text.replace(/\s+/g, '').length).toBeGreaterThanOrEqual(4000);
  });

  it('A12: cleanChapterChunk 不误删以「第二段路…」开头的正文，仍删除整行标题', () => {
    expect(cleanChapterChunk('第二段路上的风很冷。\n后面的正文')).toBe('第二段路上的风很冷。\n后面的正文');
    expect(cleanChapterChunk('第二幕 冲突升级\n正文开始')).toBe('正文开始');
    expect(cleanChapterChunk('【第一幕 开篇】\n正文')).toBe('正文');
  });

  it('cleanChapterChunk 去掉混进正文的 AI 备注，人物的括号心声和系统提示不动', () => {
    const note = '（未核对：字数为手工估算，约1145字含标点；柏承砚不在本幕锁定人物名单内，按细纲节拍仍让其开口。）';
    expect(cleanChapterChunk(`槌落。\n\n${note}\n\n他起身。\n\n注：本段约 1100 字数`)).toBe('槌落。\n\n他起身。');
    const prose = '（这老头，账算得真精。）\n\n【余烬回满！】\n\n他数了数字数，提笔批注：“（第三幕）”。';
    expect(cleanChapterChunk(prose)).toBe(prose);
  });

  it('每幕尾部带去 AI 味文风底线，Few-Shot 样板保留至 1800 字并位于靠后位置', async () => {
    const writer = new WriterService(async () => createConfiguredLlm());
    const prompts: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as { messages?: Array<{ role: string; content: string }> };
        prompts.push(body.messages?.find((m) => m.role === 'user')?.content ?? '');
        return jsonReply('他把茶碗往桌角一推，指尖沾了点水渍，没抬头看对面的人。'.repeat(25));
      }),
    );
    const sample = `${'老账房拨了两下算盘珠子，抬眼问一句，这账谁签的字。'.repeat(55)}TAIL_SAMPLE_MARK`;
    expect(sample.length).toBeGreaterThan(1300);
    expect(sample.length).toBeLessThan(1800);
    await writer.generateChapterText({
      mode: 'expand',
      chapter: SAMPLE_CHAPTER,
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      styleSample: sample,
      targetWords: 1600,
    });
    expect(prompts[0]).toContain('TAIL_SAMPLE_MARK');
    expect(prompts[0]).toContain('文风防 AI 味底线');
    expect(prompts[0].indexOf('文风防 AI 味底线')).toBeGreaterThan(prompts[0].indexOf('TAIL_SAMPLE_MARK'));
  });

  it('精修稿严重膨化超标时先收紧重试一次，仍超上限直接报错拦截保护原稿', async () => {
    const writer = new WriterService(async () => createConfiguredLlm());
    const original = '他推开院门，把背篓搁在石阶上，抬头看了眼天色，转身去井边打水。\n'.repeat(130);
    const bloated = '两扇厚重的黑漆大门轰然闭合，风灯摇晃，薄霜泛青，深不见底的眼睛盯着堂下。\n'.repeat(300);
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1;
      return jsonReply(bloated);
    }));
    const revise = writer.reviseChapterByReview({
      chapter: { ...SAMPLE_CHAPTER, chapterNo: 2, content: original, status: 'draft' },
      project: DEFAULT_PROJECT,
      characters: SAMPLE_CHARACTERS,
      openForeshadows: SAMPLE_FORESHADOWS,
      issues: [],
      targetWords: 4000,
    });
    await expect(revise).rejects.toThrow('精修稿膨化超标');
    expect(calls).toBe(2);
  });
});
