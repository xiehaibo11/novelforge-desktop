import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '@shared/constants';
import { streamLlmChat } from '../../src/main/services/llmClient';
import {
  cleanupProjectAgentTestEnv,
  installUnmockedFetchSentinel,
  makeSseResponse,
} from './fixtures';

beforeEach(() => {
  installUnmockedFetchSentinel();
});

afterEach(async () => {
  await cleanupProjectAgentTestEnv();
});

describe('streamLlmChat 跨供应商流式适配器与中断保护', () => {
  it('OpenAI 兼容 SSE 流逐帧推送增量，并在非 SSE JSON 响应时平滑回退', async () => {
    vi.stubGlobal('fetch', async () =>
      makeSseResponse([
        'data: {"choices":[{"delta":{"content":"你好，"}}]}\r\n\r\n',
        'data: {"choices":[{"delta":{"content":"新手作者！"}}]}\r\n\r\n',
        'data: [DONE]\r\n\r\n',
      ]),
    );
    const deltas: string[] = [];
    const text = await streamLlmChat(
      { ...DEFAULT_SETTINGS.llm, model: 'deepseek-flash', apiKey: 'sk-test-key' },
      [{ role: 'user', content: '打个招呼' }],
      { onDelta: (d) => deltas.push(d) },
    );
    expect(text).toBe('你好，新手作者！');
    expect(deltas).toEqual(['你好，', '新手作者！']);

    // 上游代理忽略 stream:true 返回普通 application/json 时平滑兼容
    vi.stubGlobal('fetch', async () =>
      Response.json({ choices: [{ message: { content: '整包回退响应' } }] }),
    );
    const fallbackDeltas: string[] = [];
    const full = await streamLlmChat(
      { ...DEFAULT_SETTINGS.llm, model: 'deepseek-flash', apiKey: 'sk-test-key' },
      [{ role: 'user', content: '整包' }],
      { onDelta: (d) => fallbackDeltas.push(d) },
    );
    expect(full).toBe('整包回退响应');
    expect(fallbackDeltas).toEqual(['整包回退响应']);
  });

  it('Gemini 原生 :streamGenerateContent?alt=sse 与 Anthropic /messages 流式解析正常', async () => {
    let requestedUrl = '';
    vi.stubGlobal('fetch', async (url: unknown) => {
      requestedUrl = String(url);
      return makeSseResponse([
        'data: {"candidates":[{"content":{"parts":[{"text":"黄金"}]}}]}\n\n',
        'data: {"candidates":[{"content":{"parts":[{"text":"三章"}]}}]}\n\n',
      ]);
    });
    const geminiChunks: string[] = [];
    const geminiReply = await streamLlmChat(
      {
        ...DEFAULT_SETTINGS.llm,
        providerPreset: 'gemini',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        model: 'gemini-2.5-flash',
        apiKey: 'gm-secret',
      },
      [
        { role: 'system', content: '总编' },
        { role: 'user', content: '开篇' },
      ],
      { onDelta: (c) => geminiChunks.push(c) },
    );
    expect(requestedUrl).toContain(':streamGenerateContent?alt=sse');
    expect(geminiReply).toBe('黄金三章');
    expect(geminiChunks).toEqual(['黄金', '三章']);

    vi.stubGlobal('fetch', async () =>
      makeSseResponse([
        'event: message_start\ndata: {"type":"message_start"}\n\n',
        'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"反差人设"}}\n\n',
      ]),
    );
    const claudeReply = await streamLlmChat(
      {
        ...DEFAULT_SETTINGS.llm,
        providerPreset: 'anthropic',
        baseUrl: 'https://api.anthropic.com/v1',
        model: 'claude-sonnet-4-20250514',
        apiKey: 'ak-secret',
      },
      [{ role: 'user', content: '人设' }],
    );
    expect(claudeReply).toBe('反差人设');
  });

  it('用户手动触发 AbortSignal 时立即抛出 AbortError 且绝不泄露密钥', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      streamLlmChat(
        { ...DEFAULT_SETTINGS.llm, model: 'deepseek-flash', apiKey: 'sk-super-secret' },
        [{ role: 'user', content: '测试中断' }],
        { signal: controller.signal },
      ),
    ).rejects.toMatchObject({
      name: 'AbortError',
      message: '生成已由用户手动停止',
    });

    // 上游 401 错误中的密钥会被脱敏为 [REDACTED]
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(JSON.stringify({ error: { message: 'Invalid key sk-super-secret' } }), {
          status: 401,
        }),
    );
    await expect(
      streamLlmChat(
        { ...DEFAULT_SETTINGS.llm, model: 'deepseek-flash', apiKey: 'sk-super-secret' },
        [{ role: 'user', content: '测试脱敏' }],
      ),
    ).rejects.toThrow('[REDACTED]');
  });
});
