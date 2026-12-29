// OpenAI 兼容接口流式输出实现。
import { LLM_PROVIDER_PRESETS } from '../../../shared/constants';
import type { LlmConfig } from '../../../shared/types';
import { isOpenAiReasoningModel, thinkingOffFor } from './config';
import { extractOpenAiContent } from './extractors';
import { runStreamingHttpRequest, type HttpStreamCallOptions } from './streamRunner';
import { resolveEffectiveTimeoutMs } from './timeout';
import { clampNumber, isRecord } from './utils';
import type { ChatMessage } from './utils';

export type { HttpStreamCallOptions } from './streamRunner';

function extractOpenAiDelta(parsed: unknown): string {
  if (!isRecord(parsed) || !Array.isArray(parsed.choices) || parsed.choices.length === 0) return '';
  const first: unknown = parsed.choices[0];
  if (!isRecord(first)) return '';
  if (isRecord(first.delta) && typeof first.delta.content === 'string') {
    return first.delta.content;
  }
  if (isRecord(first.message) && typeof first.message.content === 'string') {
    return first.message.content;
  }
  return '';
}

export async function streamOpenAiCompatible(
  config: LlmConfig,
  messages: ChatMessage[],
  opts: HttpStreamCallOptions = {},
): Promise<string> {
  const presetMeta = LLM_PROVIDER_PRESETS[config.providerPreset];
  const baseUrl = (config.baseUrl.trim() || presetMeta?.baseUrl || '').replace(/\/+$/, '');
  const model = config.model.trim() || presetMeta?.defaultModel || '';
  const endpoint = `${baseUrl}/chat/completions`;
  const timeoutMs = resolveEffectiveTimeoutMs(config.timeoutMs, opts.maxTokens, false);
  const temperature = clampNumber(config.temperature, 0, 2, 0.8);
  const trimmedKey = config.apiKey.trim();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream, application/json',
    ...(trimmedKey.length > 0 ? { Authorization: `Bearer ${trimmedKey}` } : {}),
  };

  const isReasoning = isOpenAiReasoningModel(config, baseUrl, model);
  const requestBody: Record<string, unknown> = {
    model,
    messages,
    stream: true,
    ...thinkingOffFor(config),
    ...(isReasoning ? {} : { temperature }),
    ...(typeof opts.maxTokens === 'number' && Number.isFinite(opts.maxTokens) && opts.maxTokens > 0
      ? { [isReasoning ? 'max_completion_tokens' : 'max_tokens']: Math.floor(opts.maxTokens) }
      : {}),
  };

  return runStreamingHttpRequest({
    providerLabel: 'LLM 接口',
    endpoint,
    headers,
    requestBody,
    secretForRedaction: trimmedKey,
    timeoutMs,
    externalSignal: opts.signal,
    onDelta: opts.onDelta,
    extractDelta: extractOpenAiDelta,
    extractFallbackFull: extractOpenAiContent,
  });
}
