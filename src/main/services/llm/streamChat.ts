// 跨供应商统一流式对话入口：HTTP 走原生 SSE 逐块推送，会员 CLI 走实时管道或平滑切片输出。
import type { LlmConfig } from '../../../shared/types';
import { callClaudeCodeCli, callOpenAiCodexCli } from './cliProviders';
import { isLlmConfigured } from './config';
import { callGeminiCli } from './geminiCli';
import { streamAnthropicNative, streamGeminiNative } from './streamNative';
import { streamOpenAiCompatible, type HttpStreamCallOptions } from './streamOpenAi';
import type { ChatMessage } from './utils';

export type StreamLlmOptions = HttpStreamCallOptions;

/** 对整包返回型 CLI（如 agy JSON 信封 / codex 输出文件）按短语义片平滑流式推送，支持随时中断 */
async function emitProgressiveChunks(
  fullText: string,
  onDelta?: (delta: string) => void,
  signal?: AbortSignal,
): Promise<void> {
  if (!onDelta || fullText.length === 0) return;
  const step = fullText.length > 1200 ? 28 : 14;
  for (let i = 0; i < fullText.length; i += step) {
    if (signal?.aborted) {
      throw Object.assign(new Error('生成已由用户手动停止'), { name: 'AbortError' });
    }
    onDelta(fullText.slice(i, i + step));
    if (i + step < fullText.length) {
      await new Promise<void>((resolve) => setTimeout(resolve, 12));
    }
  }
}

export async function streamLlmChat(
  config: LlmConfig,
  messages: ChatMessage[],
  opts: StreamLlmOptions = {},
): Promise<string> {
  if (!isLlmConfigured(config)) {
    throw new Error('LLM 尚未配置完成，请填写有效的密钥或完成会员账号登录');
  }

  if (config.providerPreset === 'claude-code') {
    let streamed = false;
    const reply = await callClaudeCodeCli(config, messages, opts.maxTokens, {
      signal: opts.signal,
      onStdoutChunk: (chunk) => {
        if (chunk.length > 0) {
          streamed = true;
          opts.onDelta?.(chunk);
        }
      },
    });
    if (!streamed && reply.length > 0) {
      await emitProgressiveChunks(reply, opts.onDelta, opts.signal);
    }
    return reply;
  }

  if (config.providerPreset === 'openai-oauth') {
    const reply = await callOpenAiCodexCli(config, messages, opts.maxTokens, {
      signal: opts.signal,
    });
    await emitProgressiveChunks(reply, opts.onDelta, opts.signal);
    return reply;
  }

  if (config.providerPreset === 'gemini-oauth') {
    let streamed = false;
    const reply = await callGeminiCli(config, messages, opts.maxTokens, {
      signal: opts.signal,
      onStdoutChunk: (chunk) => {
        if (chunk.length > 0) {
          streamed = true;
          opts.onDelta?.(chunk);
        }
      },
    });
    if (!streamed && reply.length > 0) {
      await emitProgressiveChunks(reply, opts.onDelta, opts.signal);
    }
    return reply;
  }

  if (config.providerPreset === 'gemini') {
    return streamGeminiNative(config, messages, opts);
  }
  if (config.providerPreset === 'anthropic') {
    return streamAnthropicNative(config, messages, opts);
  }
  return streamOpenAiCompatible(config, messages, opts);
}
