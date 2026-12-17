import { clampNumber } from './utils';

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
  model?: string,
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

  const isHeavyReasoningModel =
    typeof model === 'string' && /(?:^|[-/])(?:high|xhigh|opus|o1|o3|o4)(?:$|[-])/i.test(model.trim());

  let taskFloor = isCli ? 60000 : 0;
  if (tokens >= 3200) {
    taskFloor = Math.max(taskFloor, isCli && isHeavyReasoningModel ? 240000 : 180000);
  } else if (tokens >= 2000) {
    taskFloor = Math.max(taskFloor, isCli && isHeavyReasoningModel ? 210000 : 150000);
  } else if (tokens >= 800) {
    taskFloor = Math.max(
      taskFloor,
      isCli && isHeavyReasoningModel ? 180000 : isCli && typeof model === 'string' && tokens >= 1400 ? 150000 : 90000,
    );
  }

  return Math.min(MAX_LLM_TIMEOUT_MS, Math.max(configured, taskFloor));
}

export function formatTimeoutSeconds(timeoutMs: number): string {
  return timeoutMs >= 10000 ? `${Math.round(timeoutMs / 1000)} 秒` : `${timeoutMs}ms`;
}
