import { LLM_PROVIDER_PRESETS } from '../../../shared/constants';
import type { LlmConfig } from '../../../shared/types';
import { resolveHttpFetch } from '../httpFetch';
import { clampNumber, redactSecret } from './utils';
import type { ChatMessage } from './utils';
import { formatTimeoutSeconds, resolveEffectiveTimeoutMs } from './timeout';
import { extractAnthropicContent, extractGeminiContent, extractUpstreamError } from './extractors';
import { callOpenAiCompatible } from './openAiCompatible';
import { postJsonAdaptive } from './paramCompat';

export async function callGeminiNative(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
  signal?: AbortSignal,
): Promise<string> {
  const baseUrl = (config.baseUrl.trim() || LLM_PROVIDER_PRESETS.gemini.baseUrl).replace(/\/+$/, '');
  const model = config.model.trim() || LLM_PROVIDER_PRESETS.gemini.defaultModel;
  const trimmedKey = config.apiKey.trim();
  const timeoutMs = resolveEffectiveTimeoutMs(config.timeoutMs, maxTokens, false);
  const temperature = clampNumber(config.temperature, 0, 2, 0.8);

  // 如果用户改填了 OpenAI 兼容代理地址（含 /openai），平滑走 OpenAI 兼容协议
  if (/\/openai$/i.test(baseUrl)) {
    return callOpenAiCompatible(
      { ...config, baseUrl, model },
      messages,
      maxTokens,
      signal,
    );
  }

  const normalizedModel = model.replace(/^models\//, '');
  const endpoint = `${baseUrl}/models/${encodeURIComponent(normalizedModel)}:generateContent`;

  const systemParts = messages
    .filter((m) => m.role === 'system' && m.content.trim().length > 0)
    .map((m) => ({ text: m.content }));
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const generationConfig: Record<string, unknown> = { temperature };
  if (typeof maxTokens === 'number' && Number.isFinite(maxTokens) && maxTokens > 0) {
    generationConfig.maxOutputTokens = Math.floor(maxTokens);
  }

  const requestBody: Record<string, unknown> = {
    contents: contents.length > 0 ? contents : [{ role: 'user', parts: [{ text: '你好' }] }],
    generationConfig,
    ...(systemParts.length > 0 ? { systemInstruction: { parts: systemParts } } : {}),
  };

  const httpFetch = await resolveHttpFetch();
  const controller = new AbortController();
  let didTimeout = false;
  const timer = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await postJsonAdaptive(
      httpFetch,
      endpoint,
      {
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': trimmedKey,
        },
        signal: AbortSignal.any([controller.signal, ...(signal ? [signal] : [])]),
      },
      requestBody,
    );

    const rawText = await response.text();
    let parsed: unknown = null;
    if (rawText.trim().length > 0) {
      try {
        parsed = JSON.parse(rawText) as unknown;
      } catch {
        parsed = null;
      }
    }

    if (!response.ok) {
      const detail = extractUpstreamError(parsed, response.status, trimmedKey);
      throw new Error(`Gemini API 请求失败（${response.status}）：${detail}`);
    }
    return extractGeminiContent(parsed);
  } catch (err: unknown) {
    if (didTimeout || (err instanceof Error && err.name === 'AbortError')) {
      throw new Error(
        `Gemini API 请求超时（超过 ${formatTimeoutSeconds(timeoutMs)}），请检查网络/代理或调高超时设置`,
      );
    }
    if (err instanceof Error) {
      throw new Error(redactSecret(err.message, trimmedKey));
    }
    throw new Error('Gemini API 调用发生未知异常');
  } finally {
    clearTimeout(timer);
  }
}

export async function callAnthropicNative(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
  signal?: AbortSignal,
): Promise<string> {
  const baseUrl = (config.baseUrl.trim() || LLM_PROVIDER_PRESETS.anthropic.baseUrl).replace(/\/+$/, '');
  const model = config.model.trim() || LLM_PROVIDER_PRESETS.anthropic.defaultModel;
  const trimmedKey = config.apiKey.trim();
  const timeoutMs = resolveEffectiveTimeoutMs(config.timeoutMs, maxTokens, false);
  const temperature = clampNumber(config.temperature, 0, 1, 0.8);

  const endpoint = baseUrl.endsWith('/messages') ? baseUrl : `${baseUrl}/messages`;
  const systemText = messages
    .filter((m) => m.role === 'system' && m.content.trim().length > 0)
    .map((m) => m.content.trim())
    .join('\n\n');
  const chatMessages = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    }));

  const requestBody: Record<string, unknown> = {
    model,
    max_tokens:
      typeof maxTokens === 'number' && Number.isFinite(maxTokens) && maxTokens > 0
        ? Math.floor(maxTokens)
        : 2048,
    temperature,
    messages: chatMessages.length > 0 ? chatMessages : [{ role: 'user', content: '你好' }],
    ...(systemText.length > 0 ? { system: systemText } : {}),
  };

  const httpFetch = await resolveHttpFetch();
  const controller = new AbortController();
  let didTimeout = false;
  const timer = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await postJsonAdaptive(
      httpFetch,
      endpoint,
      {
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': trimmedKey,
          'anthropic-version': '2023-06-01',
        },
        signal: AbortSignal.any([controller.signal, ...(signal ? [signal] : [])]),
      },
      requestBody,
    );

    const rawText = await response.text();
    let parsed: unknown = null;
    if (rawText.trim().length > 0) {
      try {
        parsed = JSON.parse(rawText) as unknown;
      } catch {
        parsed = null;
      }
    }

    if (!response.ok) {
      const detail = extractUpstreamError(parsed, response.status, trimmedKey);
      throw new Error(`Claude API 请求失败（${response.status}）：${detail}`);
    }
    return extractAnthropicContent(parsed);
  } catch (err: unknown) {
    if (didTimeout || (err instanceof Error && err.name === 'AbortError')) {
      throw new Error(
        `Claude API 请求超时（超过 ${formatTimeoutSeconds(timeoutMs)}），请检查网络/代理或调高超时设置`,
      );
    }
    if (err instanceof Error) {
      throw new Error(redactSecret(err.message, trimmedKey));
    }
    throw new Error('Claude API 调用发生未知异常');
  } finally {
    clearTimeout(timer);
  }
}
