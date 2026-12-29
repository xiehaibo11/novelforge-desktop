export interface ChatMessage {
  readonly role: 'system' | 'user' | 'assistant';
  readonly content: string;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export { isValidHttpUrl } from '../../../shared/llmReady';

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
