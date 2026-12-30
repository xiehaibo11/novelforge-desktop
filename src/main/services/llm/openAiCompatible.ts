import { LLM_PROVIDER_PRESETS } from '../../../shared/constants';
import type { LlmConfig } from '../../../shared/types';
import { resolveHttpFetch } from '../httpFetch';
import { clampNumber, redactSecret } from './utils';
import type { ChatMessage } from './utils';
import { formatTimeoutSeconds, resolveEffectiveTimeoutMs } from './timeout';
import { isOpenAiReasoningModel, thinkingOffFor } from './config';
import { postJsonAdaptive } from './paramCompat';
import { extractOpenAiContent, extractUpstreamError } from './extractors';

export async function callOpenAiCompatible(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
  signal?: AbortSignal,
): Promise<string> {
  const presetMeta = LLM_PROVIDER_PRESETS[config.providerPreset];
  const baseUrl = (config.baseUrl.trim() || presetMeta?.baseUrl || '').replace(/\/+$/, '');
  const model = config.model.trim() || presetMeta?.defaultModel || '';
  const endpoint = `${baseUrl}/chat/completions`;
  const timeoutMs = resolveEffectiveTimeoutMs(config.timeoutMs, maxTokens, false);
  const temperature = clampNumber(config.temperature, 0, 2, 0.8);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const trimmedKey = config.apiKey.trim();
  if (trimmedKey.length > 0) {
    headers.Authorization = `Bearer ${trimmedKey}`;
  }

  const isOpenAiReasoningOrGpt5 = isOpenAiReasoningModel(config, baseUrl, model);

  const requestBody: Record<string, unknown> = {
    model,
    messages,
    ...thinkingOffFor(config),
  };
  if (!isOpenAiReasoningOrGpt5) {
    requestBody.temperature = temperature;
  }
  if (typeof maxTokens === 'number' && Number.isFinite(maxTokens) && maxTokens > 0) {
    if (isOpenAiReasoningOrGpt5) {
      requestBody.max_completion_tokens = Math.floor(maxTokens);
    } else {
      requestBody.max_tokens = Math.floor(maxTokens);
    }
  }

  const httpFetch = await resolveHttpFetch();
  const controller = new AbortController();
  let didTimeout = false;
  const timer = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await postJsonAdaptive(httpFetch, endpoint, { headers, signal: AbortSignal.any([controller.signal, ...(signal ? [signal] : [])]) }, requestBody);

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
      throw new Error(`LLM 接口请求失败（${response.status}）：${detail}`);
    }

    return extractOpenAiContent(parsed);
  } catch (err: unknown) {
    if (didTimeout || (err instanceof Error && err.name === 'AbortError')) {
      throw new Error(
        `LLM 请求超时（超过 ${formatTimeoutSeconds(timeoutMs)}），请检查网络/代理或在设置中调高超时`,
      );
    }
    if (err instanceof Error) {
      throw new Error(redactSecret(err.message, trimmedKey));
    }
    throw new Error('LLM 调用发生未知异常');
  } finally {
    clearTimeout(timer);
  }
}
