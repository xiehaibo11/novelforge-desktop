import type { LlmConfig } from '../../../shared/types';
import type { ChatMessage } from './utils';
import { formatTimeoutSeconds, resolveEffectiveTimeoutMs } from './timeout';
import { runCliProcess } from './cliProcess';
import type { ExecResult } from './cliProcess';
import {
  createAgyStreamLineParser,
  hasAgyEffortSuffix,
  hasExplicitAgyModel,
  isAgyTimeoutSignal,
  parseAgyJsonResponse,
  resolveAgyAttemptTarget,
  resolveAgyStepDownModel,
  stepDownAgyEffort,
  type AgyEffort,
} from './agyHelpers';

export {
  hasGoogleCloudProjectEnv,
  isAgyTimeoutSignal,
  parseAgyJsonResponse,
  parseAgyLoginStatus,
  resolveAgyAttemptTarget,
  resolveAgyStepDownModel,
  resolveFasterAgyFallbackModel,
} from './agyHelpers';

/** 本次运行中已确认被官方下架的型号：后续调用直接用官方默认型号，不再每次白等一轮 CLI 启动 */
const retiredModels = new Set<string>();

function isInvalidModelSignal(
  result: ExecResult,
  parsed: ReturnType<typeof parseAgyJsonResponse>,
): boolean {
  const pattern = /invalid model selection/i;
  return (
    (parsed.ok && parsed.status === 'ERROR' && pattern.test(parsed.error ?? '')) ||
    (result.code !== 0 && pattern.test(`${result.stderr}\n${result.stdout}`))
  );
}

/** 会员额度所有型号共用，换型号没用：直接用中文讲清什么时候恢复、现在能做什么 */
function throwIfQuotaExhausted(detail: string): void {
  if (!/quota reached|RESOURCE_EXHAUSTED/i.test(detail)) return;
  const hours = /resets in (\d+)h/i.exec(detail)?.[1];
  throw new Error(
    `Google 会员额度已用完${hours ? `，约 ${hours} 小时后恢复` : ''}。急着用可以在「主题与接口设置」换成别的模型来源`,
  );
}

export async function callAgyCli(
  binary: string,
  config: LlmConfig,
  messages: ChatMessage[],
  maxTokens?: number,
  options?: { readonly signal?: AbortSignal; readonly onStdoutChunk?: (chunk: string) => void },
): Promise<string> {
  const target = resolveAgyAttemptTarget(config.model, config.cliEffort);
  const timeoutMs = resolveEffectiveTimeoutMs(config.timeoutMs, maxTokens, true, target.model);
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

  let lastStreamedText = '';
  const useStreamJson = typeof options?.onStdoutChunk === 'function';

  const executeAgy = async (
    requestedModel: string,
    attemptTimeoutMs: number,
    effort: AgyEffort,
  ): Promise<ExecResult> => {
    const attemptTimeoutSec = Math.max(20, Math.ceil(attemptTimeoutMs / 1000));
    const args: string[] = [
      '--disable-slash-commands',
      '--output-format',
      useStreamJson ? 'stream-json' : 'json',
      '--print-timeout',
      `${attemptTimeoutSec}s`,
    ];
    if (hasExplicitAgyModel(requestedModel)) {
      args.push('--model', requestedModel);
      // 仅当模型 ID 未自带档位后缀时才传 --effort，避免 agy 报错 conflicts with --effort
      if (!hasAgyEffortSuffix(requestedModel)) {
        args.push('--effort', effort);
      }
    } else {
      args.push('--effort', effort);
    }
    args.push(`--print=${combinedPrompt}`);

    const streamParser = options?.onStdoutChunk
      ? createAgyStreamLineParser(options.onStdoutChunk)
      : null;

    const execResult = await runCliProcess(binary, args, {
      timeoutMs: attemptTimeoutMs + 12000,
      stripEnvKeys: ['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'GOOGLE_GENAI_USE_VERTEXAI'],
      signal: options?.signal,
      ...(streamParser ? { onStdoutChunk: (chunk: string) => streamParser.push(chunk) } : {}),
    });
    if (streamParser) {
      streamParser.flush();
      lastStreamedText = streamParser.getStreamedText();
    }
    return execResult;
  };

  let model = retiredModels.has(target.model) ? 'auto' : target.model;
  let effort: AgyEffort = target.effort;
  // 高思考档写正文给足最高 240 秒窗口，不再硬卡 135 秒；尊重用户调高的超时设置
  const firstAttemptTimeoutMs = /high$/.test(effort) ? Math.min(timeoutMs, 240000) : timeoutMs;

  let result = await executeAgy(model, firstAttemptTimeoutMs, effort);
  let parsed = parseAgyJsonResponse(result.stdout);

  if (hasExplicitAgyModel(model) && isInvalidModelSignal(result, parsed)) {
    // 官方会不定期下架整个型号系列；不写死替代型号，交给 agy 用它当前的默认型号并保留当前档位
    retiredModels.add(model);
    model = 'auto';
    result = await executeAgy(model, firstAttemptTimeoutMs, effort);
    parsed = parseAgyJsonResponse(result.stdout);
  }

  // 超时时逐级退一档（xhigh → high → medium → low），保住正文质感而非一把掉到 low
  if (isAgyTimeoutSignal(result, parsed)) {
    const nextEffort = stepDownAgyEffort(effort);
    if (nextEffort) {
      const nextModel = hasExplicitAgyModel(model)
        ? (resolveAgyStepDownModel(model) ?? model)
        : 'auto';
      const retryModel = retiredModels.has(nextModel) ? 'auto' : nextModel;
      effort = nextEffort;
      model = retryModel;
      result = await executeAgy(model, Math.max(180000, timeoutMs), effort);
      parsed = parseAgyJsonResponse(result.stdout);
      // 某些系列可能没有中间档后缀，报 invalid model 时改用 auto + 目标档位
      if (hasExplicitAgyModel(model) && isInvalidModelSignal(result, parsed)) {
        retiredModels.add(model);
        model = 'auto';
        result = await executeAgy(model, Math.max(180000, timeoutMs), effort);
        parsed = parseAgyJsonResponse(result.stdout);
      }
    }
  }

  if (isAgyTimeoutSignal(result, parsed)) {
    throw new Error(
      `Google / Antigravity 会员调用超时（超过 ${formatTimeoutSeconds(timeoutMs)}），建议在「主题与接口设置」适当调高超时或改选 -medium 档位`,
    );
  }

  if (parsed.ok) {
    if (parsed.status === 'SUCCESS') {
      const finalText = parsed.response && parsed.response.length > 0 ? parsed.response : lastStreamedText;
      if (finalText.length > 0) {
        return finalText;
      }
      throw new Error('Google / Antigravity 会员返回内容为空');
    }
    const errDetail = (parsed.error || result.stderr || '').trim().slice(0, 260);
    throwIfQuotaExhausted(errDetail);
    if (/authentication required|not signed in|login|oauth/i.test(errDetail)) {
      throw new Error(
        'Google / Antigravity 会员尚未登录或授权已过期，请在「主题与接口设置」点击「一键浏览器登录会员」重新完成 Google 账号授权。',
      );
    }
    throw new Error(
      `Google / Antigravity 会员调用失败（${parsed.status ?? 'ERROR'}）：${errDetail || '未知错误'}`,
    );
  }

  if (result.code !== 0) {
    const detail = (result.stderr || result.stdout).trim().slice(0, 260);
    throwIfQuotaExhausted(detail);
    if (/authentication required|not signed in|login|oauth/i.test(detail)) {
      throw new Error(
        'Google / Antigravity 会员尚未登录或授权已过期，请在「主题与接口设置」点击「一键浏览器登录会员」重新完成 Google 账号授权。',
      );
    }
    throw new Error(
      `Google / Antigravity 会员调用失败（exit ${result.code ?? -1}）：${detail || '未知错误'}`,
    );
  }

  const fallbackReply = result.stdout.trim();
  if (fallbackReply.length === 0) {
    throw new Error('Google / Antigravity 会员返回内容为空');
  }
  return fallbackReply;
}
