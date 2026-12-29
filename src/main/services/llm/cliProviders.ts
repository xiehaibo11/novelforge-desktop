import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { LlmConfig } from '../../../shared/types';
import type { ChatMessage } from './utils';
import { formatTimeoutSeconds, resolveEffectiveTimeoutMs } from './timeout';
import { resolveCliBinary, runCliProcess } from './cliProcess';

export async function callClaudeCodeCli(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
  options?: { readonly signal?: AbortSignal; readonly onStdoutChunk?: (chunk: string) => void },
): Promise<string> {
  const binary = await resolveCliBinary('claude');
  if (!binary) {
    throw new Error(
      '未检测到本机安装的 Claude Code CLI（claude）。请先安装 @anthropic-ai/claude-code 并登录会员账号。',
    );
  }

  const timeoutMs = resolveEffectiveTimeoutMs(config.timeoutMs, maxTokens, true);
  const systemText = messages
    .filter((m) => m.role === 'system' && m.content.trim().length > 0)
    .map((m) => m.content.trim())
    .join('\n\n');
  const promptText = messages
    .filter((m) => m.role !== 'system')
    .map((m) => (m.role === 'assistant' ? `【上轮回复】\n${m.content}` : m.content))
    .join('\n\n');

  const model = config.model.trim();
  const args: string[] = [
    '-p',
    '--output-format',
    'text',
    '--no-session-persistence',
    '--tools',
    '',
  ];
  if (model.length > 0 && model !== 'default' && model !== 'auto') {
    args.push('--model', model);
  }
  if (systemText.length > 0) {
    args.push('--system-prompt', systemText);
  }

  const result = await runCliProcess(binary, args, {
    stdinText: promptText || '你好',
    timeoutMs,
    stripEnvKeys: ['ANTHROPIC_API_KEY'],
    signal: options?.signal,
    onStdoutChunk: options?.onStdoutChunk,
  });

  if (result.timedOut) {
    throw new Error(`Claude Code 会员调用超时（超过 ${formatTimeoutSeconds(timeoutMs)}）`);
  }
  if (result.code !== 0) {
    const detail = (result.stderr || result.stdout).trim().slice(0, 240);
    if (/not logged in|login|auth/i.test(detail)) {
      throw new Error('Claude Code 会员尚未登录或会话已过期，请点击「登录 Claude 会员」完成授权。');
    }
    throw new Error(`Claude Code 调用失败（exit ${result.code ?? -1}）：${detail || '未知错误'}`);
  }

  const reply = result.stdout.trim();
  if (reply.length === 0) {
    throw new Error('Claude Code 返回内容为空');
  }
  return reply;
}

export async function callOpenAiCodexCli(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
  options?: { readonly signal?: AbortSignal },
): Promise<string> {
  const binary = await resolveCliBinary('codex');
  if (!binary) {
    throw new Error(
      '未检测到本机安装的 OpenAI Codex CLI（codex）。请先安装 @openai/codex 并使用 ChatGPT 会员登录。',
    );
  }

  const timeoutMs = resolveEffectiveTimeoutMs(config.timeoutMs, maxTokens, true);
  const systemText = messages
    .filter((m) => m.role === 'system' && m.content.trim().length > 0)
    .map((m) => m.content.trim())
    .join('\n\n');
  const userText = messages
    .filter((m) => m.role !== 'system')
    .map((m) => (m.role === 'assistant' ? `【上轮回复】\n${m.content}` : m.content))
    .join('\n\n');
  const combinedPrompt = systemText
    ? `[系统要求]\n${systemText}\n\n[用户任务]\n${userText}\n\n请直接输出最终正文或 JSON 结果，不要调用任何本地工具。`
    : userText || '你好';

  const outFile = path.join(
    os.tmpdir(),
    `novelforge-codex-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.txt`,
  );

  const model = config.model.trim();
  const args: string[] = [
    'exec',
    '--skip-git-repo-check',
    '--ephemeral',
    '-s',
    'read-only',
    '-c',
    'model_reasoning_effort="low"',
    '-o',
    outFile,
  ];
  if (model.length > 0 && model !== 'auto' && model !== 'default') {
    args.push('-m', model);
  }
  args.push('-');

  try {
    const result = await runCliProcess(binary, args, {
      stdinText: combinedPrompt,
      timeoutMs,
      stripEnvKeys: ['OPENAI_API_KEY'],
      signal: options?.signal,
    });

    if (result.timedOut) {
      throw new Error(`OpenAI 会员 (Codex) 调用超时（超过 ${formatTimeoutSeconds(timeoutMs)}）`);
    }

    let finalReply = '';
    try {
      finalReply = (await fs.readFile(outFile, 'utf8')).trim();
    } catch {
      finalReply = result.stdout.trim();
    }

    if (result.code !== 0 && finalReply.length === 0) {
      const detail = (result.stderr || result.stdout).trim().slice(0, 240);
      if (/not logged in|login|auth|unauthorized/i.test(detail)) {
        throw new Error('OpenAI 会员 (Codex) 尚未登录，请点击「登录 OpenAI 会员」完成授权。');
      }
      throw new Error(`OpenAI 会员 (Codex) 调用失败（exit ${result.code ?? -1}）：${detail || '未知错误'}`);
    }

    if (finalReply.length === 0) {
      throw new Error('OpenAI 会员 (Codex) 返回内容为空');
    }
    return finalReply;
  } finally {
    await fs.rm(outFile, { force: true }).catch(() => undefined);
  }
}
