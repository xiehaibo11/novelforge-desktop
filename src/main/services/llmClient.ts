import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { LLM_PROVIDER_PRESETS } from '../../shared/constants';
import type {
  CliAuthProvider,
  CliProviderAuthStatus,
  LlmConfig,
} from '../../shared/types';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ContentPart {
  type?: unknown;
  text?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

export const MIN_LLM_TIMEOUT_MS = 1000;
export const MAX_LLM_TIMEOUT_MS = 300000;
export const DEFAULT_LLM_TIMEOUT_MS = 90000;

/**
 * 按任务输出规模动态保障超时下限：
 * - 极短超时（< 5s）保持原样，便于快速失败或单元测试；
 * - 融书蓝图 / 长章扩写 / 深度去 AI 味（maxTokens >= 2000）自动保障至少 150s–180s，
 *   避免旧版默认 30000ms 在长 JSON/正文生成中途强行中断。
 */
export function resolveEffectiveTimeoutMs(
  configuredMs: number,
  maxTokens?: number,
  isCli = false,
): number {
  const configured = clampNumber(
    configuredMs,
    MIN_LLM_TIMEOUT_MS,
    MAX_LLM_TIMEOUT_MS,
    DEFAULT_LLM_TIMEOUT_MS,
  );
  if (configured < 5000) {
    return configured;
  }

  const tokens =
    typeof maxTokens === 'number' && Number.isFinite(maxTokens) && maxTokens > 0
      ? maxTokens
      : 0;

  let taskFloor = isCli ? 60000 : 0;
  if (tokens >= 3200) {
    taskFloor = Math.max(taskFloor, 180000);
  } else if (tokens >= 2000) {
    taskFloor = Math.max(taskFloor, 150000);
  } else if (tokens >= 800) {
    taskFloor = Math.max(taskFloor, 90000);
  }

  return Math.min(MAX_LLM_TIMEOUT_MS, Math.max(configured, taskFloor));
}

type HttpFetchFn = (url: string, init: RequestInit) => Promise<Response>;

interface ElectronNetModule {
  readonly app?: { readonly isReady?: () => boolean };
  readonly net?: {
    readonly fetch?: (
      input: string,
      init?: RequestInit & { bypassCustomProtocolHandlers?: boolean },
    ) => Promise<Response>;
  };
}

async function resolveHttpFetch(): Promise<HttpFetchFn> {
  if (typeof process !== 'undefined' && typeof process.versions?.electron === 'string') {
    try {
      // Electron net.fetch 使用 Chromium 网络栈，自动继承 macOS/Windows 系统代理（Clash/Surge/VPN），
      // 避免 Node undici 忽略系统代理导致海外 LLM 接口直连超时。
      const electronMod = (await import('electron')) as unknown as ElectronNetModule;
      const netObj = electronMod.net;
      if (electronMod.app?.isReady?.() && netObj && typeof netObj.fetch === 'function') {
        const netFetch = netObj.fetch.bind(netObj);
        return (url, init) => netFetch(url, { ...init, bypassCustomProtocolHandlers: true });
      }
    } catch {
      // 非 Electron 运行时（如 Vitest 单测）回退标准 globalThis.fetch
    }
  }
  return (url, init) => globalThis.fetch(url, init);
}

function isOpenAiOfficialEndpoint(config: LlmConfig, baseUrl: string): boolean {
  if (config.providerPreset === 'openai') {
    return true;
  }
  try {
    const hostname = new URL(baseUrl).hostname.toLowerCase();
    return hostname === 'api.openai.com' || hostname.endsWith('.api.openai.com');
  } catch {
    return false;
  }
}

function formatTimeoutSeconds(timeoutMs: number): string {
  return timeoutMs >= 10000 ? `${Math.round(timeoutMs / 1000)} 秒` : `${timeoutMs}ms`;
}

function redactSecret(message: string, secret: string): string {
  const trimmed = secret.trim();
  if (trimmed.length === 0) {
    return message;
  }
  return message.split(trimmed).join('[REDACTED]');
}

function buildAugmentedPath(): string {
  const home = os.homedir();
  const extraDirs = [
    '/opt/homebrew/bin',
    '/opt/homebrew/sbin',
    '/usr/local/bin',
    path.join(home, '.local/bin'),
    path.join(home, '.npm-global/bin'),
    path.join(home, '.volta/bin'),
    path.join(home, '.asdf/shims'),
  ];
  const existing = (process.env.PATH ?? '').split(path.delimiter).filter((p) => p.length > 0);
  const merged = Array.from(new Set([...extraDirs, ...existing]));
  return merged.join(path.delimiter);
}

async function resolveCliBinary(binaryName: 'claude' | 'codex'): Promise<string | null> {
  const dirs = buildAugmentedPath().split(path.delimiter);
  for (const dir of dirs) {
    const candidate = path.join(dir, binaryName);
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // keep probing
    }
  }
  return null;
}

interface ExecResult {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
  readonly timedOut: boolean;
}

function runCliProcess(
  binaryPath: string,
  args: readonly string[],
  options: {
    stdinText?: string;
    timeoutMs: number;
    stripEnvKeys?: readonly string[];
  },
): Promise<ExecResult> {
  return new Promise((resolve, reject) => {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      PATH: buildAugmentedPath(),
      NO_COLOR: '1',
    };
    for (const key of options.stripEnvKeys ?? []) {
      delete env[key];
    }

    const child = spawn(binaryPath, [...args], {
      shell: false,
      env,
      cwd: os.tmpdir(),
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
      setTimeout(() => {
        if (!child.killed) {
          child.kill('SIGKILL');
        }
      }, 2000).unref();
    }, options.timeoutMs);

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut });
    });

    if (options.stdinText !== undefined) {
      child.stdin.write(options.stdinText, 'utf8');
    }
    child.stdin.end();
  });
}

function extractOpenAiContent(payload: unknown): string {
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

function extractGeminiContent(payload: unknown): string {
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

function extractAnthropicContent(payload: unknown): string {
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

function extractUpstreamError(payload: unknown, fallbackStatus: number, apiKey: string): string {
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

export function isCliAuthPreset(preset: LlmConfig['providerPreset']): preset is CliAuthProvider {
  return preset === 'openai-oauth' || preset === 'claude-code';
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

async function callGeminiNative(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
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
    const response = await httpFetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': trimmedKey,
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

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

async function callAnthropicNative(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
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
    const response = await httpFetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': trimmedKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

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

async function callClaudeCodeCli(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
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

async function callOpenAiCodexCli(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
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

async function callOpenAiCompatible(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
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

  const isOpenAiReasoningOrGpt5 =
    isOpenAiOfficialEndpoint(config, baseUrl) && /^(o1|o3|o4|gpt-5)/i.test(model);

  const requestBody: Record<string, unknown> = {
    model,
    messages,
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
    const response = await httpFetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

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

export async function callLlmChat(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
): Promise<string> {
  if (!isLlmConfigured(config)) {
    throw new Error('LLM 尚未配置完成，请填写有效的密钥或完成会员账号登录');
  }

  if (config.providerPreset === 'claude-code') {
    return callClaudeCodeCli(config, messages, maxTokens);
  }
  if (config.providerPreset === 'openai-oauth') {
    return callOpenAiCodexCli(config, messages, maxTokens);
  }
  if (config.providerPreset === 'gemini') {
    return callGeminiNative(config, messages, maxTokens);
  }
  if (config.providerPreset === 'anthropic') {
    return callAnthropicNative(config, messages, maxTokens);
  }
  return callOpenAiCompatible(config, messages, maxTokens);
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
  return {
    latencyMs,
    model: config.model.trim() || presetMeta?.defaultModel || config.providerPreset,
    preview,
  };
}

export async function getCliProviderAuthStatus(
  provider: CliAuthProvider,
): Promise<CliProviderAuthStatus> {
  const checkedAt = new Date().toISOString();
  const binaryName = provider === 'claude-code' ? 'claude' : 'codex';
  const binaryPath = await resolveCliBinary(binaryName);

  if (!binaryPath) {
    return {
      provider,
      installed: false,
      loggedIn: false,
      summary:
        provider === 'claude-code'
          ? '未检测到本机 Claude Code CLI（请先运行 npm i -g @anthropic-ai/claude-code）'
          : '未检测到本机 OpenAI Codex CLI（请先运行 npm i -g @openai/codex）',
      checkedAt,
    };
  }

  let version: string | undefined;
  try {
    const verRes = await runCliProcess(binaryPath, ['--version'], { timeoutMs: 5000 });
    const firstLine = (verRes.stdout || verRes.stderr).trim().split('\n')[0]?.trim();
    if (firstLine) {
      version = firstLine.slice(0, 48);
    }
  } catch {
    // ignore version failure
  }

  if (provider === 'claude-code') {
    try {
      const statusRes = await runCliProcess(binaryPath, ['auth', 'status'], {
        timeoutMs: 8000,
        stripEnvKeys: ['ANTHROPIC_API_KEY'],
      });
      const raw = statusRes.stdout.trim();
      const parsed = raw ? (JSON.parse(raw) as unknown) : null;
      if (isRecord(parsed) && parsed.loggedIn === true) {
        const sub =
          typeof parsed.subscriptionType === 'string' && parsed.subscriptionType.trim().length > 0
            ? parsed.subscriptionType.trim().toUpperCase()
            : '会员';
        const authMethod = typeof parsed.authMethod === 'string' ? parsed.authMethod : 'claude.ai';
        const accountLabel =
          typeof parsed.email === 'string' && parsed.email.trim().length > 0
            ? parsed.email.trim()
            : authMethod;
        return {
          provider,
          installed: true,
          loggedIn: true,
          binaryPath,
          ...(version ? { version } : {}),
          accountLabel,
          subscriptionType: sub,
          summary: `已登录 Claude ${sub} 会员（${accountLabel}），免 API Key 直接可用`,
          checkedAt,
        };
      }
    } catch {
      // fall through to not logged in
    }
    return {
      provider,
      installed: true,
      loggedIn: false,
      binaryPath,
      ...(version ? { version } : {}),
      summary: '已检测到 Claude Code CLI，但尚未登录会员账号，点击下方按钮一键授权登录',
      checkedAt,
    };
  }

  // OpenAI Codex CLI
  try {
    const statusRes = await runCliProcess(binaryPath, ['login', 'status'], {
      timeoutMs: 8000,
      stripEnvKeys: ['OPENAI_API_KEY'],
    });
    const combined = `${statusRes.stdout}\n${statusRes.stderr}`.trim();
    const loggedIn = statusRes.code === 0 && /logged in/i.test(combined);
    if (loggedIn) {
      const isChatGpt = /chatgpt/i.test(combined);
      const subLabel = isChatGpt ? 'ChatGPT 会员' : 'OpenAI 账号';
      return {
        provider,
        installed: true,
        loggedIn: true,
        binaryPath,
        ...(version ? { version } : {}),
        accountLabel: combined.split('\n')[0]?.trim() || subLabel,
        subscriptionType: subLabel,
        summary: `已登录 ${subLabel}（${combined.split('\n')[0]?.trim() || 'Codex'}），免 API Key 直接可用`,
        checkedAt,
      };
    }
  } catch {
    // fall through
  }

  return {
    provider,
    installed: true,
    loggedIn: false,
    binaryPath,
    ...(version ? { version } : {}),
    summary: '已检测到 OpenAI Codex CLI，但尚未登录 ChatGPT 会员，点击下方按钮一键授权登录',
    checkedAt,
  };
}

export async function loginCliProvider(provider: CliAuthProvider): Promise<CliProviderAuthStatus> {
  const binaryName = provider === 'claude-code' ? 'claude' : 'codex';
  const binaryPath = await resolveCliBinary(binaryName);
  if (!binaryPath) {
    return getCliProviderAuthStatus(provider);
  }
  const args = provider === 'claude-code' ? ['auth', 'login'] : ['login'];
  const result = await runCliProcess(binaryPath, args, {
    timeoutMs: 120000,
    stripEnvKeys: provider === 'claude-code' ? ['ANTHROPIC_API_KEY'] : ['OPENAI_API_KEY'],
  });
  if (result.timedOut) {
    throw new Error('等待浏览器会员登录超时（>120秒），请在浏览器完成授权后点击「刷新状态」');
  }
  return getCliProviderAuthStatus(provider);
}

export async function logoutCliProvider(provider: CliAuthProvider): Promise<CliProviderAuthStatus> {
  const binaryName = provider === 'claude-code' ? 'claude' : 'codex';
  const binaryPath = await resolveCliBinary(binaryName);
  if (binaryPath) {
    const args = provider === 'claude-code' ? ['auth', 'logout'] : ['logout'];
    await runCliProcess(binaryPath, args, { timeoutMs: 15000 }).catch(() => undefined);
  }
  return getCliProviderAuthStatus(provider);
}

export function extractJsonFromLlmResponse(raw: string): unknown {
  const trimmed = raw.trim();
  const fenceMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate) as unknown;
  } catch {
    const firstObj = candidate.indexOf('{');
    const lastObj = candidate.lastIndexOf('}');
    const firstArr = candidate.indexOf('[');
    const lastArr = candidate.lastIndexOf(']');

    const trySlice = (start: number, end: number): unknown => {
      if (start !== -1 && end > start) {
        try {
          return JSON.parse(candidate.slice(start, end + 1)) as unknown;
        } catch {
          return undefined;
        }
      }
      return undefined;
    };

    if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
      const arrResult = trySlice(firstArr, lastArr);
      if (arrResult !== undefined) {
        return arrResult;
      }
    }
    const objResult = trySlice(firstObj, lastObj);
    if (objResult !== undefined) {
      return objResult;
    }
    throw new Error('无法从 LLM 输出中解析有效 JSON');
  }
}
