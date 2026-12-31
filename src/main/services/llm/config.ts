import type { LlmConfig } from '../../../shared/types';

export { isCliAuthPreset, isLlmConfigured, requireLlm } from '../../../shared/llmReady';

function isOpenAiOfficialEndpoint(config: LlmConfig, baseUrl: string): boolean {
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

/** o 系列与 gpt-5 及以后各代：不收 temperature，输出上限改叫 max_completion_tokens */
export function isOpenAiReasoningModel(config: LlmConfig, baseUrl: string, model: string): boolean {
  return isOpenAiOfficialEndpoint(config, baseUrl) && /^(?:o\d|gpt-(?:[5-9]|\d{2}))/i.test(model);
}

/** DeepSeek 新型号默认先深度思考，会吃掉正文的输出额度；关掉后与旧的 deepseek-chat 行为一致 */
export function thinkingOffFor(config: LlmConfig): Record<string, unknown> {
  return config.providerPreset === 'deepseek' ? { thinking: { type: 'disabled' } } : {};
}
