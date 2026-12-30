import { LLM_PROVIDER_PRESETS } from '../../../shared/constants';
import type { LlmConfig } from '../../../shared/types';
import type { ChatMessage } from './utils';
import { isLlmConfigured } from './config';
import { callClaudeCodeCli, callOpenAiCodexCli } from './cliProviders';
import { callAnthropicNative, callGeminiNative } from './nativeProviders';
import { callOpenAiCompatible } from './openAiCompatible';
import { callGeminiCli } from './geminiCli';
import { resolveModel, withCurrentModel, withThinkingRoom } from './modelFollow';

function callHttpProvider(config: LlmConfig, messages: ChatMessage[], maxTokens?: number, signal?: AbortSignal): Promise<string> {
  if (config.providerPreset === 'gemini') {
    return callGeminiNative(config, messages, maxTokens, signal);
  }
  if (config.providerPreset === 'anthropic') {
    return callAnthropicNative(config, messages, maxTokens, signal);
  }
  return callOpenAiCompatible(config, messages, maxTokens, signal);
}

export async function callLlmChat(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
  signal?: AbortSignal,
): Promise<string> {
  if (!isLlmConfigured(config)) {
    throw new Error('LLM 尚未配置完成，请填写有效的密钥或完成会员账号登录');
  }

  if (config.providerPreset === 'claude-code') {
    return callClaudeCodeCli(config, messages, maxTokens, { signal });
  }
  if (config.providerPreset === 'openai-oauth') {
    return callOpenAiCodexCli(config, messages, maxTokens, { signal });
  }
  if (config.providerPreset === 'gemini-oauth') {
    return callGeminiCli(config, messages, maxTokens, { signal });
  }
  return withCurrentModel(config, (ready) => callHttpProvider(ready, messages, withThinkingRoom(ready, maxTokens), signal));
}

export async function testLlmConfig(
  config: LlmConfig,
): Promise<{ latencyMs: number; model: string; preview: string }> {
  const startedAt = Date.now();
  const reply = await callLlmChat(
    config,
    [
      {
        role: 'system',
        content: '你是连接测试助手，请用不超过20个汉字简洁回复，不要加多余解释。',
      },
      {
        role: 'user',
        content: '请回复：穿书热更工坊连接成功',
      },
    ],
    64,
  );
  const latencyMs = Math.max(1, Date.now() - startedAt);
  const preview = reply.replace(/\s+/g, ' ').trim().slice(0, 80);
  const presetMeta = LLM_PROVIDER_PRESETS[config.providerPreset];
  const used = await resolveModel(config);
  return {
    latencyMs,
    model: used.model.trim() || presetMeta?.defaultModel || config.providerPreset,
    preview,
  };
}
