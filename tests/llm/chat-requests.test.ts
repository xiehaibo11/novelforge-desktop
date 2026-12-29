import { afterEach, describe, expect, it, vi } from 'vitest';
import { LLM_PROVIDER_PRESETS } from '@shared/constants';
import { callLlmChat } from '../../src/main/services/llmClient';

describe('Multi-Provider LlmClient (Gemini / Anthropic / CLI Membership)', () => {
  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('calls native Google Gemini generateContent endpoint with x-goog-api-key header and systemInstruction', async () => {
    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: Record<string, unknown> = {};

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        capturedUrl = String(input);
        capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
        capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: '穿书热更工坊连接成功' }],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const reply = await callLlmChat(
      {
        providerPreset: 'gemini',
        baseUrl: LLM_PROVIDER_PRESETS.gemini.baseUrl,
        apiKey: 'AIzaSy-secret-gemini-key',
        model: 'gemini-2.5-flash',
        temperature: 0.7,
        timeoutMs: 10000,
      },
      [
        { role: 'system', content: '你是测试助手' },
        { role: 'user', content: '你好' },
      ],
      128,
    );

    expect(reply).toBe('穿书热更工坊连接成功');
    expect(capturedUrl).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    );
    expect(capturedUrl).not.toContain('AIzaSy');
    expect(capturedHeaders['x-goog-api-key']).toBe('AIzaSy-secret-gemini-key');
    expect(capturedBody.systemInstruction).toEqual({ parts: [{ text: '你是测试助手' }] });
  });

  it('calls native Anthropic Messages API with x-api-key and anthropic-version headers', async () => {
    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: Record<string, unknown> = {};

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        capturedUrl = String(input);
        capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
        capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            content: [{ type: 'text', text: 'Claude 连接成功' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const reply = await callLlmChat(
      {
        providerPreset: 'anthropic',
        baseUrl: LLM_PROVIDER_PRESETS.anthropic.baseUrl,
        apiKey: 'sk-ant-test-key-0001',
        model: 'claude-sonnet-4-5',
        temperature: 0.6,
        timeoutMs: 10000,
      },
      [
        { role: 'system', content: '简洁回复' },
        { role: 'user', content: '测试' },
      ],
      256,
    );

    expect(reply).toBe('Claude 连接成功');
    expect(capturedUrl).toBe('https://api.anthropic.com/v1/messages');
    expect(capturedHeaders['x-api-key']).toBe('sk-ant-test-key-0001');
    expect(capturedHeaders['anthropic-version']).toBe('2023-06-01');
    expect(capturedBody.system).toBe('简洁回复');
    expect(capturedBody.max_tokens).toBe(2512); // 256 之外给思考留余量
  });

  it('uses max_completion_tokens and omits temperature for OpenAI o-series / gpt-5 models', async () => {
    const capturedBodies: Array<Record<string, unknown>> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
        capturedBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: 'OK' } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    await callLlmChat(
      {
        providerPreset: 'openai',
        baseUrl: LLM_PROVIDER_PRESETS.openai.baseUrl,
        apiKey: 'sk-test-openai-reasoning',
        model: 'o4-mini',
        temperature: 0.8,
        timeoutMs: 30000,
      },
      [{ role: 'user', content: '融书测试' }],
      2600,
    );

    await callLlmChat(
      {
        providerPreset: 'openai',
        baseUrl: LLM_PROVIDER_PRESETS.openai.baseUrl,
        apiKey: 'sk-test-openai-standard',
        model: 'gpt-4o-mini',
        temperature: 0.8,
        timeoutMs: 30000,
      },
      [{ role: 'user', content: '融书测试' }],
      2600,
    );

    expect(capturedBodies).toHaveLength(2);
    expect(capturedBodies[0].max_completion_tokens).toBe(7200);
    expect(capturedBodies[0].max_tokens).toBeUndefined();
    expect(capturedBodies[0].temperature).toBeUndefined();

    expect(capturedBodies[1].max_tokens).toBe(7200);
    expect(capturedBodies[1].max_completion_tokens).toBeUndefined();
    expect(capturedBodies[1].temperature).toBe(0.8);
  });
});
