import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeAiIntensity } from '@shared/types';
import { DeAiService } from '../../src/main/services/deAiService';
import { createConfiguredLlm } from './fixtures';

const SAMPLE = '林默抬手指着阵盘，“先别急。”玄霄子冷哼一声，拂袖坐下，半晌没有说话。';

function stubLlmReply(content: string): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  );
}

function rewriteWith(intensity: DeAiIntensity, text: string = SAMPLE) {
  const service = new DeAiService(async () => createConfiguredLlm());
  return service.rewriteDeAi(text, {
    mode: 'llm',
    intensity,
    preserveDialogue: true,
    styleTags: ['通用'],
  });
}

describe('LLM 改写结果校验（D9）', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('返回超出字数上限时回退本地并给出中文提示', async () => {
    stubLlmReply(SAMPLE.repeat(2));
    const result = await rewriteWith('light');
    expect(result.modeUsed).toBe('local');
    expect(result.warning).toContain('字数上限');
  });

  it('档位上限内的扩写仍然采用 LLM 结果（light 允许 +30%）', async () => {
    const reply = SAMPLE + SAMPLE.slice(0, Math.floor(SAMPLE.length * 0.2));
    stubLlmReply(reply);
    const result = await rewriteWith('light');
    expect(result.modeUsed).toBe('llm');
    expect(result.warning).toBeUndefined();
  });

  it('台词引号被吞掉时回退本地并提示对话引号', async () => {
    stubLlmReply(SAMPLE.replace(/[“”]/g, ''));
    const result = await rewriteWith('medium');
    expect(result.modeUsed).toBe('local');
    expect(result.warning).toContain('对话引号');
  });
});

/** 按「待改写原文」回声的桩：shortCalls 次以内只回前一半（模拟模型写短或被截断），之后原样返回 */
function stubHalfThenFull(shortCalls: number): ReturnType<typeof vi.fn> {
  let calls = 0;
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as { messages: { content: string }[] };
    const prompt = body.messages[body.messages.length - 1]?.content ?? '';
    const source = prompt.slice(prompt.indexOf('待改写原文：\n') + '待改写原文：\n'.length);
    calls += 1;
    const content = calls <= shortCalls ? source.slice(0, Math.floor(source.length / 2)) : source;
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const chars = (text: string): number => text.replace(/\s+/g, '').length;
// 4000 字以上的整章，没有套话，本地引擎基本不改字数
const LONG_CHAPTER = '他推开院门，把背篓搁在石阶上，抬头看了眼天色，转身去井边打水。\n'.repeat(140);

describe('LLM 精修字数下限与平台规范', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('提示词带上番茄平台规范和字数下限', async () => {
    const fetchMock = stubHalfThenFull(0);
    await rewriteWith('medium');
    const prompt = String((fetchMock.mock.calls[0]?.[1] as RequestInit).body);
    expect(prompt).toContain('番茄平台规范');
    expect(prompt).toContain('分段');
    expect(prompt).toContain('字数硬约束');
  });

  it('第一次写短会重试一次，重试够字数就用大模型结果', async () => {
    const fetchMock = stubHalfThenFull(1);
    const result = await rewriteWith('medium');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body)).toContain('上一版改写只有');
    expect(result.modeUsed).toBe('llm');
    expect(result.warning).toBeUndefined();
  });

  it('4000 字以上的章节两次都写短时，该段改用本地引擎，精修后仍不少于 4000 字', async () => {
    expect(chars(LONG_CHAPTER)).toBeGreaterThan(4000);
    stubHalfThenFull(Number.POSITIVE_INFINITY);
    const result = await rewriteWith('hardcore', LONG_CHAPTER);
    expect(chars(result.rewrittenText)).toBeGreaterThanOrEqual(4000);
    expect(result.modeUsed).toBe('local');
    expect(result.warning).toContain('改短');
  });
});
