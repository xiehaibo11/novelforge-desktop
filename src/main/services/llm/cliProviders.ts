import { getPlatform } from '../../platform';
import * as path from '../../platform/path';
import type { LlmConfig } from '../../../shared/types';
import type { ChatMessage } from './utils';
import { formatTimeoutSeconds, resolveEffectiveTimeoutMs } from './timeout';
import { resolveCliBinary, runCliProcess } from './cliProcess';
import { listCodexModels } from './modelCatalog';

/** 选了具体型号（而不是跟随官方默认）；这类型号会被官方停用，停用后改用官方默认 */
function isExplicitModel(model: string): boolean {
  return model.length > 0 && model !== 'auto' && model !== 'default';
}

/** 时限设得比这还短，说明作者要的是快速失败，超时不重试 */
const MIN_RETRY_TIMEOUT_MS = 30000;

/** 没指定深度的都是写正文这类重活。不能交给命令行默认：Fable 5.2 默认写一幕要 296 秒，会超时降到 low；high 是 130～157 秒 */
const DEFAULT_EFFORT = 'high';

/** 旧版命令行没有 --effort；碰到过一次就不再带，也不再靠它重试 */
let effortSupported = true;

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
  const explicitModel = isExplicitModel(model);
  const args: string[] = [
    '-p',
    '--output-format',
    'text',
    '--no-session-persistence',
    '--tools',
    '',
  ];
  if (explicitModel) {
    args.push('--model', model);
  }
  if (effortSupported) {
    args.push('--effort', config.cliEffort ?? DEFAULT_EFFORT);
  }
  if (systemText.length > 0) {
    args.push('--system-prompt', systemText);
  }

  const result = await runCliProcess(binary, args, {
    stdinText: promptText || '你好',
    timeoutMs,
    stripEnvKeys: ['ANTHROPIC_API_KEY'],
    // 不带作者自己装的插件、钩子和 CLAUDE.md：有个插件要求「结尾说明没检查什么」，结果写进了小说正文。用环境变量，旧版命令行不认识也不报错
    env: { CLAUDE_CODE_SAFE_MODE: '1' },
    signal: options?.signal,
    onStdoutChunk: options?.onStdoutChunk,
  });

  if (result.timedOut) {
    // 多半是想得太久：降到低深度再试一次。已经吐出正文的不重来，免得接成两份
    if (effortSupported && config.cliEffort !== 'low' && result.stdout.length === 0 && timeoutMs >= MIN_RETRY_TIMEOUT_MS) {
      return callClaudeCodeCli({ ...config, cliEffort: 'low' }, messages, maxTokens, options);
    }
    throw new Error(`Claude Code 会员调用超时（超过 ${formatTimeoutSeconds(timeoutMs)}）`);
  }
  if (result.code !== 0) {
    if (explicitModel && /issue with the selected model/i.test(`${result.stdout}\n${result.stderr}`)) {
      return callClaudeCodeCli({ ...config, model: 'default' }, messages, maxTokens, options);
    }
    if (args.includes('--effort') && /unknown option.*--effort/i.test(result.stderr)) {
      effortSupported = false;
      return callClaudeCodeCli(config, messages, maxTokens, options);
    }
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

class CodexModelGoneError extends Error {}

/** 本次运行中确认过的结果：想用的型号 → 这个账号实际能用的型号 */
const codexWorkingModel = new Map<string, string>();
const MAX_CODEX_MODEL_TRIES = 4;

/** 型号停用或没对这个账号开放时，依次改试官方默认型号和会员名单里的其他型号 */
export async function callOpenAiCodexCli(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
  options?: { readonly signal?: AbortSignal },
): Promise<string> {
  const wanted = config.model.trim() || 'auto';
  const tried = new Set<string>();
  let model: string | undefined = codexWorkingModel.get(wanted) ?? wanted;
  for (;;) {
    tried.add(model);
    try {
      const reply = await runCodexOnce({ ...config, model }, messages, maxTokens, options);
      codexWorkingModel.set(wanted, model);
      return reply;
    } catch (err: unknown) {
      if (!(err instanceof CodexModelGoneError) || tried.size >= MAX_CODEX_MODEL_TRIES) throw err;
      model = ['auto', ...(await listCodexModels())].find((m) => !tried.has(m));
      if (!model) throw err;
    }
  }
}

async function runCodexOnce(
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
    getPlatform().env.tempDir,
    `novelforge-codex-${Date.now()}-${Math.random().toString(36).slice(2, 10)}.txt`,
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
  if (isExplicitModel(model)) {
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
      finalReply = (await getPlatform().fs.readText(outFile)).trim();
    } catch {
      finalReply = result.stdout.trim();
    }

    if (result.code !== 0 && finalReply.length === 0) {
      const output = (result.stderr || result.stdout).trim();
      // Codex 先打印一大段运行信息，真正的原因在最后的 ERROR 行
      const detail = (output.match(/^ERROR: .*$/gm)?.pop() ?? output).slice(0, 240);
      if (/requires a newer version of Codex/i.test(detail)) {
        throw new Error('本机的 Codex 版本太旧，用不了 OpenAI 的新型号。请在终端运行 npm install -g @openai/codex@latest 更新后再试');
      }
      if (/model.*(?:is not supported|not found|does not exist)/i.test(detail)) {
        throw new CodexModelGoneError(`ChatGPT 会员暂时没有可用的型号：${detail}`);
      }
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
    await getPlatform().fs.remove(outFile).catch(() => undefined);
  }
}
