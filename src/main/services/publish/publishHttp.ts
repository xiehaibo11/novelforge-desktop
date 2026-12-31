import type { PublishApiConfig } from '../../../shared/types';
import { resolveHttpFetch } from '../httpFetch';

export const PUBLISH_TIMEOUT_MS = 25000;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 远程发布地址必须 https；仅 loopback 允许 http（令牌不会明文离开本机）。 */
export function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:') {
      return true;
    }
    // shortcut: 仅识别 localhost/127.0.0.1/::1 三种回环地址，若需支持 127.x 网段再扩展
    return parsed.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  } catch {
    return false;
  }
}

export function redactSecrets(message: string, secrets: readonly string[]): string {
  let out = message;
  for (const secret of secrets) {
    const trimmed = secret.trim();
    if (trimmed.length > 0) {
      out = out.split(trimmed).join('[REDACTED]');
    }
  }
  return out;
}

export async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  secrets: readonly string[],
): Promise<{ ok: boolean; status: number; rawText: string; parsed: unknown }> {
  const httpFetch = await resolveHttpFetch();
  const controller = new AbortController();
  let didTimeout = false;
  const timer = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, PUBLISH_TIMEOUT_MS);

  try {
    const response = await httpFetch(url, {
      ...init,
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
    return {
      ok: response.ok,
      status: response.status,
      rawText: redactSecrets(rawText, secrets),
      parsed,
    };
  } catch (err: unknown) {
    if (didTimeout || (err instanceof Error && err.name === 'AbortError')) {
      throw new Error(`发布接口请求超时（>${Math.round(PUBLISH_TIMEOUT_MS / 1000)}秒）`);
    }
    if (err instanceof Error) {
      throw new Error(redactSecrets(err.message, secrets));
    }
    throw new Error('发布接口网络请求异常');
  } finally {
    clearTimeout(timer);
  }
}

export function extractApiErrorDetail(parsed: unknown, status: number, rawText: string): string {
  if (isRecord(parsed)) {
    if (typeof parsed.message === 'string' && parsed.message.trim().length > 0) {
      return parsed.message.trim().slice(0, 180);
    }
    if (isRecord(parsed.error) && typeof parsed.error.message === 'string') {
      return parsed.error.message.trim().slice(0, 180);
    }
  }
  const snippet = rawText.trim().slice(0, 140);
  return snippet ? `HTTP ${status}: ${snippet}` : `HTTP ${status}`;
}

export function buildWebhookHeaders(config: PublishApiConfig): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'NovelForge-Desktop/1.0',
  };
  const headerName = config.webhookAuthHeader.trim() || 'Authorization';
  const token = config.webhookToken.trim();
  if (token.length > 0) {
    if (headerName.toLowerCase() === 'authorization' && !/^(Bearer|Basic|Token)\s+/i.test(token)) {
      headers[headerName] = `Bearer ${token}`;
    } else {
      headers[headerName] = token;
    }
  }
  return headers;
}

/** btoa 只认单字节字符，中文要先编成 UTF-8 字节 */
export function utf8ToBase64(text: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function buildWpHeaders(config: PublishApiConfig): Record<string, string> {
  const basic = utf8ToBase64(`${config.wpUsername.trim()}:${config.wpAppPassword.trim()}`);
  return {
    'Content-Type': 'application/json',
    Authorization: `Basic ${basic}`,
  };
}

export function buildGitHubHeaders(config: PublishApiConfig): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'NovelForge-Desktop/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
    Authorization: `Bearer ${config.githubToken.trim()}`,
  };
}
