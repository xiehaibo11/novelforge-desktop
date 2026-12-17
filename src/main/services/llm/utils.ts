export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

export function redactSecret(message: string, secret: string): string {
  const trimmed = secret.trim();
  if (trimmed.length === 0) {
    return message;
  }
  return message.split(trimmed).join('[REDACTED]');
}
