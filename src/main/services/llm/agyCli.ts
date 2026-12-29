import type { LlmConfig } from '../../../shared/types';
import { isRecord } from './utils';
import type { ChatMessage } from './utils';
import { formatTimeoutSeconds, resolveEffectiveTimeoutMs } from './timeout';
import { runCliProcess } from './cliProcess';
import type { ExecResult } from './cliProcess';

export function parseAgyLoginStatus(output: string): {
  readonly signedIn: boolean;
  readonly accountLabel?: string;
} {
  const trimmed = output.trim();
  const signedInMatch = /Signed in as\s+([^\s()]+)(?:\s*\(([^)]+)\))?/i.exec(trimmed);
  if (signedInMatch && signedInMatch[1]) {
    return {
      signedIn: true,
      accountLabel: signedInMatch[1].trim(),
    };
  }
  if (/signed in|authenticated|logged in/i.test(trimmed) && !/not\s+(?:signed|logged)\s+in/i.test(trimmed)) {
    return { signedIn: true };
  }
  return { signedIn: false };
}

export function parseAgyJsonResponse(stdout: string): {
  readonly ok: boolean;
  readonly status?: string;
  readonly response?: string;
  readonly error?: string;
} {
  const trimmed = stdout.trim();
  if (trimmed.length === 0) {
    return { ok: false };
  }

  const tryParse = (raw: string): Record<string, unknown> | null => {
    try {
      const parsed: unknown = JSON.parse(raw);
      return isRecord(parsed) ? parsed : null;
    } catch {
      return null;
    }
  };

  let envelope = tryParse(trimmed);
  if (!envelope) {
    const lines = trimmed
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('{') && line.endsWith('}'));
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      envelope = tryParse(lines[i]);
      if (envelope) {
        break;
      }
    }
  }

  if (!envelope) {
    return { ok: false };
  }

  const status = typeof envelope.status === 'string' ? envelope.status.trim().toUpperCase() : undefined;
  const response = typeof envelope.response === 'string' ? envelope.response.trim() : undefined;
  const error = typeof envelope.error === 'string' ? envelope.error.trim() : undefined;

  return {
    ok: true,
    ...(status ? { status } : {}),
    ...(response !== undefined ? { response } : {}),
    ...(error ? { error } : {}),
  };
}

export function hasGoogleCloudProjectEnv(): boolean {
  return Boolean(
    (process.env.GOOGLE_CLOUD_PROJECT ?? '').trim() ||
      (process.env.GOOGLE_CLOUD_PROJECT_ID ?? '').trim(),
  );
}

export function resolveFasterAgyFallbackModel(model: string): string | null {
  const trimmed = model.trim();
  if (/-(?:xhigh|high|medium)$/i.test(trimmed)) {
    return trimmed.replace(/-(?:xhigh|high|medium)$/i, '-low');
  }
  return null;
}

export function isAgyTimeoutSignal(
  result: ExecResult,
  parsed: ReturnType<typeof parseAgyJsonResponse>,
): boolean {
  if (result.timedOut) {
    return true;
  }
  const combinedErr = `${parsed.error ?? ''}\n${result.stderr}`;
  return /print\s+timeout|timed?\s*out/i.test(combinedErr);
}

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

function hasExplicitModel(model: string): boolean {
  return model.length > 0 && model !== 'auto' && model !== 'default';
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
  options?: { readonly signal?: AbortSignal },
): Promise<string> {
  const configuredModel = config.model.trim();
  const timeoutMs = resolveEffectiveTimeoutMs(config.timeoutMs, maxTokens, true, configuredModel);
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

  const executeAgy = async (
    requestedModel: string,
    attemptTimeoutMs: number,
    effort = 'low',
  ): Promise<ExecResult> => {
    const attemptTimeoutSec = Math.max(20, Math.ceil(attemptTimeoutMs / 1000));
    const args: string[] = [
      '--disable-slash-commands',
      '--output-format',
      'json',
      '--print-timeout',
      `${attemptTimeoutSec}s`,
    ];
    if (hasExplicitModel(requestedModel)) {
      args.push('--model', requestedModel);
      // 仅当模型 ID 未自带档位后缀时才传 --effort low，避免 agy 报错 conflicts with --effort=low
      if (!/-(?:none|low|medium|high|xhigh|max)$/i.test(requestedModel)) {
        args.push('--effort', 'low');
      }
    } else {
      args.push('--effort', effort);
    }
    args.push(`--print=${combinedPrompt}`);

    return runCliProcess(binary, args, {
      timeoutMs: attemptTimeoutMs + 12000,
      stripEnvKeys: ['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'GOOGLE_GENAI_USE_VERTEXAI'],
      signal: options?.signal,
    });
  };

  // 用户选的思考档位（-high 等）：型号被下架改用官方默认型号时，档位保持不变
  const tier = /-(low|medium|high|xhigh)$/i.exec(configuredModel)?.[1]?.toLowerCase() ?? 'low';
  let model = retiredModels.has(configuredModel) ? 'auto' : configuredModel;
  // 若用户选了 -high/-xhigh 深度思考档位，首轮限时最多 135 秒，超时立即切至极速 -low 档位重试，避免白等且不掉回本地模板
  const firstAttemptTimeoutMs = /high$/.test(tier) ? Math.min(timeoutMs, 135000) : timeoutMs;

  let result = await executeAgy(model, firstAttemptTimeoutMs, tier);
  let parsed = parseAgyJsonResponse(result.stdout);

  if (hasExplicitModel(model) && isInvalidModelSignal(result, parsed)) {
    // 官方会不定期下架整个型号系列；不写死替代型号，交给 agy 用它当前的默认型号
    retiredModels.add(model);
    model = 'auto';
    result = await executeAgy(model, firstAttemptTimeoutMs, tier);
    parsed = parseAgyJsonResponse(result.stdout);
  }

  if (isAgyTimeoutSignal(result, parsed) && tier !== 'low') {
    result = await executeAgy(
      resolveFasterAgyFallbackModel(model) ?? 'auto',
      Math.max(150000, timeoutMs),
    );
    parsed = parseAgyJsonResponse(result.stdout);
  }

  if (isAgyTimeoutSignal(result, parsed)) {
    throw new Error(
      `Google / Antigravity 会员调用超时（超过 ${formatTimeoutSeconds(timeoutMs)}），建议在「主题与接口设置」将模型切换为 auto 或 -low 结尾的极速档位`,
    );
  }

  if (parsed.ok) {
    if (parsed.status === 'SUCCESS') {
      if (parsed.response && parsed.response.length > 0) {
        return parsed.response;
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
