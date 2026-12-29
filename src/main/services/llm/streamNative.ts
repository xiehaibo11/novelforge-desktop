// Gemini 原生与 Anthropic 原生接口流式输出实现。
import { LLM_PROVIDER_PRESETS } from '../../../shared/constants';
import type { LlmConfig } from '../../../shared/types';
import { extractAnthropicContent, extractGeminiContent } from './extractors';
import { streamOpenAiCompatible } from './streamOpenAi';
import { runStreamingHttpRequest, type HttpStreamCallOptions } from './streamRunner';
import { resolveEffectiveTimeoutMs } from './timeout';
import { clampNumber, isRecord } from './utils';
import type { ChatMessage } from './utils';

function extractGeminiDelta(parsed: unknown): string {
  if (!isRecord(parsed) || !Array.isArray(parsed.candidates) || parsed.candidates.length === 0) return '';
  const candidate: unknown = parsed.candidates[0];
  if (!isRecord(candidate) || !isRecord(candidate.content) || !Array.isArray(candidate.content.parts)) {
    return '';
  }
  return candidate.content.parts
    .map((p: unknown) => (isRecord(p) && typeof p.text === 'string' ? p.text : ''))
    .join('');
}

function extractAnthropicDelta(parsed: unknown): string {
  if (!isRecord(parsed)) return '';
  if (parsed.type === 'content_block_delta' && isRecord(parsed.delta) && typeof parsed.delta.text === 'string') {
    return parsed.delta.text;
  }
  return '';
}

export async function streamGeminiNative(
  config: LlmConfig,
  messages: ChatMessage[],
  opts: HttpStreamCallOptions = {},
): Promise<string> {
  const baseUrl = (config.baseUrl.trim() || LLM_PROVIDER_PRESETS.gemini.baseUrl).replace(/\/+$/, '');
  const model = config.model.trim() || LLM_PROVIDER_PRESETS.gemini.defaultModel;
  if (/\/openai$/i.test(baseUrl)) {
    return streamOpenAiCompatible({ ...config, baseUrl, model }, messages, opts);
  }
  const trimmedKey = config.apiKey.trim();
  const normalizedModel = model.replace(/^models\//, '');
  const systemParts = messages
    .filter((m) => m.role === 'system' && m.content.trim().length > 0)
    .map((m) => ({ text: m.content }));
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));

  return runStreamingHttpRequest({
    providerLabel: 'Gemini API',
    endpoint: `${baseUrl}/models/${encodeURIComponent(normalizedModel)}:streamGenerateContent?alt=sse`,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': trimmedKey },
    requestBody: {
      contents: contents.length > 0 ? contents : [{ role: 'user', parts: [{ text: '你好' }] }],
      generationConfig: {
        temperature: clampNumber(config.temperature, 0, 2, 0.8),
        ...(typeof opts.maxTokens === 'number' && opts.maxTokens > 0
          ? { maxOutputTokens: Math.floor(opts.maxTokens) }
          : {}),
      },
      ...(systemParts.length > 0 ? { systemInstruction: { parts: systemParts } } : {}),
    },
    secretForRedaction: trimmedKey,
    timeoutMs: resolveEffectiveTimeoutMs(config.timeoutMs, opts.maxTokens, false),
    externalSignal: opts.signal,
    onDelta: opts.onDelta,
    extractDelta: extractGeminiDelta,
    extractFallbackFull: extractGeminiContent,
  });
}

export async function streamAnthropicNative(
  config: LlmConfig,
  messages: ChatMessage[],
  opts: HttpStreamCallOptions = {},
): Promise<string> {
  const baseUrl = (config.baseUrl.trim() || LLM_PROVIDER_PRESETS.anthropic.baseUrl).replace(/\/+$/, '');
  const model = config.model.trim() || LLM_PROVIDER_PRESETS.anthropic.defaultModel;
  const trimmedKey = config.apiKey.trim();
  const systemText = messages
    .filter((m) => m.role === 'system' && m.content.trim().length > 0)
    .map((m) => m.content.trim())
    .join('\n\n');
  const chatMessages = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }));

  return runStreamingHttpRequest({
    providerLabel: 'Claude API',
    endpoint: baseUrl.endsWith('/messages') ? baseUrl : `${baseUrl}/messages`,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': trimmedKey,
      'anthropic-version': '2023-06-01',
    },
    requestBody: {
      model,
      max_tokens: typeof opts.maxTokens === 'number' && opts.maxTokens > 0 ? Math.floor(opts.maxTokens) : 2048,
      temperature: clampNumber(config.temperature, 0, 1, 0.8),
      stream: true,
      messages: chatMessages.length > 0 ? chatMessages : [{ role: 'user', content: '你好' }],
      ...(systemText.length > 0 ? { system: systemText } : {}),
    },
    secretForRedaction: trimmedKey,
    timeoutMs: resolveEffectiveTimeoutMs(config.timeoutMs, opts.maxTokens, false),
    externalSignal: opts.signal,
    onDelta: opts.onDelta,
    extractDelta: extractAnthropicDelta,
    extractFallbackFull: extractAnthropicContent,
  });
}
