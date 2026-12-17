import { afterEach, describe, expect, it } from 'vitest';
import { LLM_PROVIDER_PRESETS } from '@shared/constants';
import { StorageService } from '../../src/main/services/storageService';
import { createTempDirTracker } from './fixtures';

const tmp = createTempDirTracker();

describe('Multi-Provider LlmClient (Gemini / Anthropic / CLI Membership)', () => {
  afterEach(async () => {
    await tmp.cleanup();
  });

  it('persists gemini, claude-code, and openai-oauth presets cleanly in StorageService', async () => {
    const tmpDir = await tmp.create('novelforge-llm-presets-');
    const storage = new StorageService(tmpDir);

    const defaults = await storage.getSettings();
    for (const preset of [
      'gemini',
      'gemini-oauth',
      'claude-code',
      'openai-oauth',
      'anthropic',
    ] as const) {
      await storage.saveSettings({
        ...defaults,
        llm: {
          ...defaults.llm,
          providerPreset: preset,
          baseUrl: LLM_PROVIDER_PRESETS[preset].baseUrl,
          model: LLM_PROVIDER_PRESETS[preset].defaultModel,
          apiKey: '',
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
});
