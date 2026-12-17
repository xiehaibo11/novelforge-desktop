import { isRecord, redactSecret } from './utils';

export interface ContentPart {
  type?: unknown;
  text?: unknown;
}

export function extractOpenAiContent(payload: unknown): string {
  if (!isRecord(payload)) {
    throw new Error('LLM 返回数据结构异常：顶层非对象');
  }
  const choices = payload.choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    throw new Error('LLM 未返回可用候选回复');
  }
  const firstChoice = choices[0];
  if (!isRecord(firstChoice)) {
    throw new Error('LLM 候选回复格式无效');
  }
  const message = firstChoice.message;
  if (!isRecord(message)) {
    throw new Error('LLM 缺少 message 字段');
  }

  const content = message.content;
  if (typeof content === 'string') {
    return content.trim();
  }
  if (Array.isArray(content)) {
    const joined = content
      .map((part: unknown): string => {
        if (!isRecord(part)) {
          return '';
        }
        const typedPart = part as ContentPart;
        return typeof typedPart.text === 'string' ? typedPart.text : '';
      })
      .join('')
      .trim();
    if (joined.length > 0) {
      return joined;
    }
  }
  if (firstChoice.finish_reason === 'length') {
    throw new Error('LLM 输出达到最大 token 限制且未产出正文，建议更换响应更快的非推理模型或调高输出长度');
  }
  throw new Error('LLM 返回内容为空');
}

export function extractGeminiContent(payload: unknown): string {
  if (!isRecord(payload)) {
    throw new Error('Gemini 返回数据结构异常');
  }
  const candidates = payload.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) {
    const blockReason =
      isRecord(payload.promptFeedback) && typeof payload.promptFeedback.blockReason === 'string'
        ? payload.promptFeedback.blockReason
        : '';
    throw new Error(
      blockReason ? `Gemini 请求被安全策略拦截（${blockReason}）` : 'Gemini 未返回可用候选内容',
    );
  }
  const first = candidates[0];
  if (!isRecord(first) || !isRecord(first.content) || !Array.isArray(first.content.parts)) {
    throw new Error('Gemini 候选回复格式异常');
  }
  const text = first.content.parts
    .map((part: unknown) => (isRecord(part) && typeof part.text === 'string' ? part.text : ''))
    .join('')
    .trim();
  if (text.length === 0) {
    throw new Error('Gemini 返回文本为空');
  }
  return text;
}

export function extractAnthropicContent(payload: unknown): string {
  if (!isRecord(payload) || !Array.isArray(payload.content)) {
    throw new Error('Claude API 返回数据结构异常');
  }
  const text = payload.content
    .map((part: unknown) => {
      if (!isRecord(part)) return '';
      return part.type === 'text' && typeof part.text === 'string' ? part.text : '';
    })
    .join('')
    .trim();
  if (text.length === 0) {
    throw new Error('Claude API 返回内容为空');
  }
  return text;
}

export function extractUpstreamError(payload: unknown, fallbackStatus: number, apiKey: string): string {
  if (isRecord(payload)) {
    const errObj = payload.error;
    if (isRecord(errObj) && typeof errObj.message === 'string' && errObj.message.trim().length > 0) {
      return redactSecret(errObj.message.trim(), apiKey);
    }
    if (typeof payload.message === 'string' && payload.message.trim().length > 0) {
      return redactSecret(payload.message.trim(), apiKey);
    }
  }
  return `HTTP ${fallbackStatus}`;
}
