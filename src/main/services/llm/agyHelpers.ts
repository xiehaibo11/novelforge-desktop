// Antigravity CLI (agy) 纯辅助函数：状态解析、JSON 信封解析、思考档位映射与逐级降档。
import type { LlmConfig } from '../../../shared/types';
import { getPlatform } from '../../platform';
import type { ExecResult } from './cliProcess';
import { isRecord } from './utils';

export type AgyEffort = 'low' | 'medium' | 'high' | 'xhigh';

const TIER_SUFFIX = /-(low|medium|high|xhigh)$/i;
const ANY_EFFORT_SUFFIX = /-(?:none|low|medium|high|xhigh|max)$/i;

const TIER_RANK: Readonly<Record<AgyEffort, number>> = {
  low: 1,
  medium: 2,
  high: 3,
  xhigh: 4,
};

const STEP_DOWN_TIER: Readonly<Record<AgyEffort, AgyEffort | null>> = {
  xhigh: 'high',
  high: 'medium',
  medium: 'low',
  low: null,
};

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

  // 兼容 --output-format stream-json 末尾的 {"event":"result","result":{status,response,error}} 信封
  if (envelope.event === 'result' && isRecord(envelope.result)) {
    envelope = envelope.result;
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

/** 解析 agy --output-format stream-json 的 NDJSON 流，实时提取 agent_response 的 text_delta */
export function createAgyStreamLineParser(onDelta: (delta: string) => void): {
  readonly push: (chunk: string) => void;
  readonly flush: () => void;
  readonly getStreamedText: () => string;
} {
  let buffer = '';
  let streamed = '';

  const consumeLine = (rawLine: string): void => {
    const line = rawLine.trim();
    if (!line.startsWith('{') || !line.endsWith('}')) return;
    try {
      const parsed: unknown = JSON.parse(line);
      if (!isRecord(parsed) || parsed.event !== 'step_update' || !isRecord(parsed.step_update)) {
        return;
      }
      const update = parsed.step_update;
      if (update.step_type !== 'agent_response' || typeof update.text_delta !== 'string') {
        return;
      }
      if (update.text_delta.length > 0) {
        streamed += update.text_delta;
        onDelta(update.text_delta);
      }
    } catch {
      // 忽略非 JSON 日志行
    }
  };

  return {
    push(chunk: string): void {
      if (!chunk) return;
      buffer += chunk.replace(/\r\n/g, '\n');
      let nl = buffer.indexOf('\n');
      while (nl !== -1) {
        consumeLine(buffer.slice(0, nl));
        buffer = buffer.slice(nl + 1);
        nl = buffer.indexOf('\n');
      }
    },
    flush(): void {
      if (buffer.trim().length > 0) {
        consumeLine(buffer);
      }
      buffer = '';
    },
    getStreamedText(): string {
      return streamed.trim();
    },
  };
}

export function hasGoogleCloudProjectEnv(): boolean {
  const { env } = getPlatform();
  return Boolean(
    (env.get('GOOGLE_CLOUD_PROJECT') ?? '').trim() || (env.get('GOOGLE_CLOUD_PROJECT_ID') ?? '').trim(),
  );
}

export function hasExplicitAgyModel(model: string): boolean {
  const trimmed = model.trim();
  return trimmed.length > 0 && trimmed !== 'auto' && trimmed !== 'default';
}

export function hasAgyEffortSuffix(model: string): boolean {
  return ANY_EFFORT_SUFFIX.test(model.trim());
}

/** 快速 JSON 杂活（对话、分场、记账等）用：一步切到同系列 -low */
export function resolveFasterAgyFallbackModel(model: string): string | null {
  const trimmed = model.trim();
  if (/-(?:xhigh|high|medium)$/i.test(trimmed)) {
    return trimmed.replace(/-(?:xhigh|high|medium)$/i, '-low');
  }
  return null;
}

/** 超时降级用：逐级退一档（xhigh → high → medium → low），不一把掉到 low */
export function resolveAgyStepDownModel(model: string): string | null {
  const trimmed = model.trim();
  const match = TIER_SUFFIX.exec(trimmed);
  if (!match) return null;
  const next = STEP_DOWN_TIER[match[1].toLowerCase() as AgyEffort];
  return next ? trimmed.replace(TIER_SUFFIX, `-${next}`) : null;
}

export function stepDownAgyEffort(effort: AgyEffort): AgyEffort | null {
  return STEP_DOWN_TIER[effort];
}

/**
 * 结合单次调用要求的 cliEffort 计算实际型号与思考深度：
 * - 没指定 cliEffort（写正文）：保留用户所选档位；auto 或无后缀型号默认用 high；
 * - 指定了 low / medium（分场、记账、大纲、去 AI 味等）：若当前型号高于该档位，自动降到该档位，不往上抬。
 */
export function resolveAgyAttemptTarget(
  configuredModel: string,
  requestedEffort?: LlmConfig['cliEffort'],
): { readonly model: string; readonly effort: AgyEffort } {
  const trimmed = configuredModel.trim() || 'auto';
  const suffixMatch = TIER_SUFFIX.exec(trimmed);
  if (suffixMatch) {
    const modelTier = suffixMatch[1].toLowerCase() as AgyEffort;
    if (requestedEffort && TIER_RANK[requestedEffort] < TIER_RANK[modelTier]) {
      return {
        model: trimmed.replace(TIER_SUFFIX, `-${requestedEffort}`),
        effort: requestedEffort,
      };
    }
    return { model: trimmed, effort: modelTier };
  }
  return {
    model: trimmed,
    effort: requestedEffort ?? 'high',
  };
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
