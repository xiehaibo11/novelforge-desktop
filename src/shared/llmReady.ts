// 「大模型是否已配置好」的唯一判定：主进程和界面层都用这一份，避免两边各写一套而不一致。

import { LLM_PROVIDER_PRESETS } from './constants';
import type { CliAuthProvider, LlmConfig } from './types';

/** 会员账号登录类通道（走本机命令行，不需要 Key 和地址） */
export function isCliAuthPreset(preset: LlmConfig['providerPreset']): preset is CliAuthProvider {
  return preset === 'openai-oauth' || preset === 'claude-code' || preset === 'gemini-oauth';
}

export function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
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
