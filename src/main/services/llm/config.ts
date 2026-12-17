import { LLM_PROVIDER_PRESETS } from '../../../shared/constants';
import type { CliAuthProvider, LlmConfig } from '../../../shared/types';
import { isValidHttpUrl } from './utils';

export function isOpenAiOfficialEndpoint(config: LlmConfig, baseUrl: string): boolean {
  if (config.providerPreset === 'openai') {
    return true;
  }
  try {
    const hostname = new URL(baseUrl).hostname.toLowerCase();
    return hostname === 'api.openai.com' || hostname.endsWith('.api.openai.com');
  } catch {
    return false;
  }
}

export function isCliAuthPreset(preset: LlmConfig['providerPreset']): preset is CliAuthProvider {
  return preset === 'openai-oauth' || preset === 'claude-code' || preset === 'gemini-oauth';
}

export function isLlmConfigured(config: LlmConfig): boolean {
  if (isCliAuthPreset(config.providerPreset)) {
    return true;
  }
  const presetMeta = LLM_PROVIDER_PRESETS[config.providerPreset];
  const baseUrl = config.baseUrl.trim() || presetMeta?.baseUrl || '';
  const model = config.model.trim() || presetMeta?.defaultModel || '';
  if (baseUrl.length === 0 || model.length === 0) {
    return false;
  }
  if (!isValidHttpUrl(baseUrl)) {
    return false;
  }
  if (config.providerPreset === 'ollama') {
    return true;
  }
  return config.apiKey.trim().length > 0;
}
