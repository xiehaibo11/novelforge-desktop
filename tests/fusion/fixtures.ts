import { DEFAULT_SETTINGS } from '@shared/constants';
import type { LlmConfig } from '@shared/types';

export function createUnconfiguredLlm(): LlmConfig {
  return {
    ...DEFAULT_SETTINGS.llm,
    apiKey: '',
  };
}

export function createConfiguredLlm(): LlmConfig {
  return {
    ...DEFAULT_SETTINGS.llm,
    apiKey: 'sk-test-secret-key-9999',
    baseUrl: 'https://api.example.com/v1',
    model: 'deepseek-chat',
    timeoutMs: 5000,
  };
}
