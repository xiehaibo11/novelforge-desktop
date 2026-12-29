import type { LlmConfig } from '../../../shared/types';

export { isCliAuthPreset, isLlmConfigured } from '../../../shared/llmReady';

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
