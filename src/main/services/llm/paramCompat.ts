// 新型号常会取消旧参数：厂商明确拒绝哪个，就去掉哪个重发，并记住，下次直接不带。
import type { HttpFetchFn } from '../httpFetch';
import { isRecord } from './utils';

type Quirk = 'temperature' | 'max_tokens' | 'thinking';
const known = new Map<string, readonly Quirk[]>();

function detectQuirk(errorText: string): Quirk | null {
  if (/max_tokens/.test(errorText) && /max_completion_tokens/.test(errorText)) return 'max_tokens';
  if (/temperature/i.test(errorText)) return 'temperature';
  return /thinking/i.test(errorText) ? 'thinking' : null;
}

function adapt(body: Readonly<Record<string, unknown>>, quirks: readonly Quirk[]): Record<string, unknown> {
  const next: Record<string, unknown> = { ...body };
  if (quirks.includes('thinking')) delete next.thinking;
  if (quirks.includes('temperature')) {
    delete next.temperature;
    if (isRecord(next.generationConfig)) {
      const { temperature: _dropped, ...rest } = next.generationConfig;
      next.generationConfig = rest;
    }
  }
  if (quirks.includes('max_tokens') && next.max_tokens !== undefined) {
    next.max_completion_tokens = next.max_tokens;
    delete next.max_tokens;
  }
  return next;
}

export async function postJsonAdaptive(
  httpFetch: HttpFetchFn,
  endpoint: string,
  init: { readonly headers: Record<string, string>; readonly signal: AbortSignal },
  body: Readonly<Record<string, unknown>>,
): Promise<Response> {
  const key = `${endpoint}|${String(body.model ?? '')}`;
  for (;;) {
    const quirks = known.get(key) ?? [];
    const res = await httpFetch(endpoint, { method: 'POST', ...init, body: JSON.stringify(adapt(body, quirks)) });
    if (res.status !== 400) return res;
    const quirk = detectQuirk(await res.clone().text());
    if (!quirk || quirks.includes(quirk)) return res;
    known.set(key, [...quirks, quirk]);
  }
}
