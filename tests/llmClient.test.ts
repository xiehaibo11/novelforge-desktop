import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, LLM_PROVIDER_PRESETS } from '@shared/constants';
import {
  callLlmChat,
  isLlmConfigured,
  resolveEffectiveTimeoutMs,
} from '../src/main/services/llmClient';
import { StorageService } from '../src/main/services/storageService';

describe('Multi-Provider LlmClient (Gemini / Anthropic / CLI Membership)', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('recognizes openai-oauth and claude-code membership presets as configured without requiring an API key', () => {
    expect(
      isLlmConfigured({
        ...DEFAULT_SETTINGS.llm,
        providerPreset: 'openai-oauth',
        baseUrl: '',
        apiKey: '',
        model: 'auto',
      }),
    ).toBe(true);
    expect(
      isLlmConfigured({
        ...DEFAULT_SETTINGS.llm,
        providerPreset: 'claude-code',
        baseUrl: '',
        apiKey: '',
        model: 'sonnet',
      }),
    ).toBe(true);
    // Gemini and Anthropic require API key
    expect(
      isLlmConfigured({
        ...DEFAULT_SETTINGS.llm,
        providerPreset: 'gemini',
        baseUrl: LLM_PROVIDER_PRESETS.gemini.baseUrl,
        apiKey: '',
        model: 'gemini-2.5-flash',
      }),
    ).toBe(false);
    expect(
      isLlmConfigured({
        ...DEFAULT_SETTINGS.llm,
        providerPreset: 'gemini',
        baseUrl: LLM_PROVIDER_PRESETS.gemini.baseUrl,
        apiKey: 'AIzaTestKey123456',
        model: 'gemini-2.5-flash',
      }),
    ).toBe(true);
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
    expect(capturedBody.max_tokens).toBe(256);
  });

  it('persists gemini, claude-code, and openai-oauth presets cleanly in StorageService', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'novelforge-llm-presets-'));
    tempDirs.push(tmpDir);
    const storage = new StorageService(tmpDir);

    const defaults = await storage.getSettings();
    for (const preset of ['gemini', 'claude-code', 'openai-oauth', 'anthropic'] as const) {
      await storage.saveSettings({
        ...defaults,
        llm: {
          ...defaults.llm,
          providerPreset: preset,
          baseUrl: LLM_PROVIDER_PRESETS[preset].baseUrl,
          model: LLM_PROVIDER_PRESETS[preset].defaultModel,
          apiKey: preset === 'gemini' ? 'AIza-demo' : '',
        },
      });
      const reloaded = await new StorageService(tmpDir).getSettings();
      expect(reloaded.llm.providerPreset).toBe(preset);
      expect(reloaded.llm.model).toBe(LLM_PROVIDER_PRESETS[preset].defaultModel);
    }

    await storage.saveSettings({
      ...defaults,
      llm: { ...defaults.llm, timeoutMs: 240000 },
    });
    const reloadedLongTimeout = await new StorageService(tmpDir).getSettings();
    expect(reloadedLongTimeout.llm.timeoutMs).toBe(240000);
  });

  it('auto-upgrades legacy 30s timeout for heavy fusion/writing tasks while keeping quick ping fast', () => {
    // Legacy persisted settings.json has timeoutMs = 30000
    expect(resolveEffectiveTimeoutMs(30000, 64, false)).toBe(30000);
    expect(resolveEffectiveTimeoutMs(30000, 64, true)).toBe(60000);
    expect(resolveEffectiveTimeoutMs(30000, 1200, false)).toBe(90000);
    expect(resolveEffectiveTimeoutMs(30000, 2600, false)).toBe(150000);
    expect(resolveEffectiveTimeoutMs(30000, 3600, false)).toBe(180000);
    expect(resolveEffectiveTimeoutMs(30000, 2600, true)).toBe(150000);

    // Explicit longer user timeout is respected up to 300s
    expect(resolveEffectiveTimeoutMs(240000, 2600, false)).toBe(240000);
    expect(resolveEffectiveTimeoutMs(500000, 2600, false)).toBe(300000);

    // Intentional ultra-short timeout (<5s) is not inflated
    expect(resolveEffectiveTimeoutMs(1500, 2600, false)).toBe(1500);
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
    expect(capturedBodies[0].max_completion_tokens).toBe(2600);
    expect(capturedBodies[0].max_tokens).toBeUndefined();
    expect(capturedBodies[0].temperature).toBeUndefined();

    expect(capturedBodies[1].max_tokens).toBe(2600);
    expect(capturedBodies[1].max_completion_tokens).toBeUndefined();
    expect(capturedBodies[1].temperature).toBe(0.8);
  });
});
