import type { LlmConfig } from '../../../shared/types';
import type { ChatMessage } from './utils';
import { formatTimeoutSeconds, resolveEffectiveTimeoutMs } from './timeout';
import { resolveCliBinary, runCliProcess } from './cliProcess';
import {
  LEGACY_GEMINI_INDIVIDUAL_RETIRED_HINT,
  isLegacyGeminiIndividualRetiredError,
  readGeminiOAuthSessionState,
} from './geminiOAuth';
import { callAgyCli, hasGoogleCloudProjectEnv } from './agyCli';

export async function callGeminiCli(
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
  options?: { readonly signal?: AbortSignal; readonly onStdoutChunk?: (chunk: string) => void },
): Promise<string> {
  const agyBinary = await resolveCliBinary('agy');
  if (agyBinary) {
    return callAgyCli(agyBinary, config, messages, maxTokens, {
      signal: options?.signal,
      onStdoutChunk: options?.onStdoutChunk,
    });
  }

  const binary = await resolveCliBinary('gemini');
  if (!binary) {
    throw new Error(
      '未检测到本机 Google Antigravity CLI（agy）。请前往 https://antigravity.google 安装 Antigravity CLI 并登录 Google 账号，或使用「Gemini API」填写密钥。',
    );
  }
  if (!hasGoogleCloudProjectEnv()) {
    throw new Error(LEGACY_GEMINI_INDIVIDUAL_RETIRED_HINT);
  }

  const state = await readGeminiOAuthSessionState();
  if (!state.hasAuthSetting && !state.hasCredFile && !state.activeEmail) {
    throw new Error(
      'Google / Gemini 会员尚未登录，请先在「主题与接口设置」点击「一键浏览器登录会员」完成 Google 账号授权。',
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

  const model = config.model.trim();
  const args: string[] = ['--skip-trust', '-o', 'text', '--approval-mode', 'plan'];
  if (model.length > 0 && model !== 'auto' && model !== 'default') {
    args.push('-m', model);
  }
  args.push('-p', '请严格按标准输入中的要求直接输出最终结果，不要附加多余解释。');

  const result = await runCliProcess(binary, args, {
    stdinText: combinedPrompt,
    timeoutMs,
    stripEnvKeys: ['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'GOOGLE_GENAI_USE_VERTEXAI'],
    signal: options?.signal,
    onStdoutChunk: options?.onStdoutChunk,
  });

  if (result.timedOut) {
    throw new Error(`Google / Gemini 会员调用超时（超过 ${formatTimeoutSeconds(timeoutMs)}）`);
  }
  if (result.code !== 0) {
    const rawDetail = (result.stderr || result.stdout).trim();
    if (isLegacyGeminiIndividualRetiredError(rawDetail)) {
      throw new Error(LEGACY_GEMINI_INDIVIDUAL_RETIRED_HINT);
    }
    const detail = rawDetail.slice(0, 260);
    if (/auth|login|oauth|GEMINI_API_KEY|Please set an Auth method/i.test(detail)) {
      throw new Error(
        'Google / Gemini 会员尚未登录或授权已过期，请点击「一键浏览器登录会员」重新完成 Google 账号授权。',
      );
    }
    throw new Error(
      `Google / Gemini 会员调用失败（exit ${result.code ?? -1}）：${detail || '未知错误'}`,
    );
  }

  const reply = result.stdout.trim();
  if (reply.length === 0) {
    throw new Error('Google / Gemini 会员返回内容为空');
  }
  return reply;
}
