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

/** 出内容的功能都由 AI 来做：没接上就直接报错，不拿本地模板顶替 */
export function requireLlm(config: LlmConfig): void {
  if (!isLlmConfigured(config)) {
    throw new Error('还没接入 AI，请先到「主题与接口设置」里连接大模型');
  }
}
