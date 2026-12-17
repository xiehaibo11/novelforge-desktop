// IPC 安全返回：统一把异常转换为 Result，并脱敏错误信息。

import type { Result } from '../../shared/types';

export function redactSensitiveText(raw: string, extraSecrets?: readonly string[]): string {
  let sanitized = raw
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/Basic\s+[A-Za-z0-9+/=]+/gi, 'Basic [REDACTED]')
    .replace(/\b(?:sk|ghp|gho|ghu|ghs)_[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_KEY]')
    .replace(/\bgithub_pat_[A-Za-z0-9_]{12,}\b/g, '[REDACTED_KEY]')
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_KEY]')
    .replace(/\bAIza[A-Za-z0-9_-]{20,}\b/g, '[REDACTED_KEY]')
    .replace(
      /(api[_-]?key|authorization)\s*[:=]\s*["']?[^\s"',;}]+["']?/gi,
      '$1=[REDACTED]',
    );

  if (extraSecrets) {
    for (const secret of extraSecrets) {
      const trimmed = secret.trim();
      if (trimmed.length >= 4) {
        sanitized = sanitized.split(trimmed).join('[REDACTED]');
      }
    }
  }

  return sanitized.length > 500 ? `${sanitized.slice(0, 500)}...` : sanitized;
}

export function validationError<T>(message: string): Result<T> {
  return { ok: false, error: { code: 'VALIDATION_ERROR', message } };
}

export async function toSafeResult<T>(
  fn: () => Promise<T> | T,
  errorCode: string,
  extraSecrets?: readonly string[],
): Promise<Result<T>> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (err: unknown) {
    const rawMessage = err instanceof Error ? err.message : '未知服务异常';
    const message = redactSensitiveText(rawMessage, extraSecrets);
    return { ok: false, error: { code: errorCode, message } };
  }
}
