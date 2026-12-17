import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, LLM_PROVIDER_PRESETS } from '@shared/constants';
import { isLlmConfigured } from '../../src/main/services/llmClient';

describe('Multi-Provider LlmClient (Gemini / Anthropic / CLI Membership)', () => {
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
    expect(
      isLlmConfigured({
        ...DEFAULT_SETTINGS.llm,
        providerPreset: 'gemini-oauth',
        baseUrl: '',
        apiKey: '',
        model: 'auto',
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
});
