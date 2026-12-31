// 厂商型号名单：直接向厂商要当前在用的型号，不在程序里写死型号名（厂商几个月就换一批）。
import { getPlatform } from '../../platform';
import * as path from '../../platform/path';
import { LLM_PROVIDER_PRESETS } from '../../../shared/constants';
import type { LlmConfig, ProviderModelList } from '../../../shared/types';
import { resolveHttpFetch } from '../httpFetch';
import { resolveCliBinary, runCliProcess } from './cliProcess';
import { extractUpstreamError } from './extractors';
import { isRecord, redactSecret } from './utils';

export interface ModelEntry {
  readonly id: string;
  /** 发布时间（毫秒）；厂商没给时为 0 */
  readonly created: number;
}

const NOT_FOR_WRITING =
  /embed|rerank|bge|whisper|tts|audio|speech|realtime|-live|transcri|image|imagen|veo|video|sora|dall-?e|moderation|guard|ocr|search|codex|robotics|computer-use|aqa|lyria|flux|diffusion/i;
const GENERIC_WORDS = new Set(['latest', 'preview', 'experimental', 'exp', 'beta', 'instruct', 'models']);
const UNSTABLE = /preview|exp|beta/i;

function toEntry(raw: unknown): ModelEntry | null {
  if (!isRecord(raw)) return null;
  const rawId = typeof raw.id === 'string' ? raw.id : typeof raw.name === 'string' ? raw.name : '';
  const id = rawId.replace(/^models\//, '').trim();
  if (!id || id.length > 120 || NOT_FOR_WRITING.test(id)) return null;
  // 已停用或已定停用日期的不再推荐
  if (raw.lifecycle === 'deprecated' || raw.lifecycle === 'retired' || raw.shutdown_date) return null;
  if (Array.isArray(raw.supportedGenerationMethods) && !raw.supportedGenerationMethods.includes('generateContent')) return null;
  const created =
    typeof raw.created === 'number' ? raw.created * 1000 : typeof raw.created_at === 'string' ? Date.parse(raw.created_at) || 0 : 0;
  return { id, created };
}

export function parseModelList(payload: unknown): ModelEntry[] {
  if (!isRecord(payload)) return [];
  const list = Array.isArray(payload.data) ? payload.data : Array.isArray(payload.models) ? payload.models : [];
  const entries = list.map(toEntry).filter((e): e is ModelEntry => e !== null);
  const ids = new Set(entries.map((e) => e.id));
  // 同一型号带日期的快照（xxx-2026-08-07 / xxx-20260807）不重复列出
  return entries.filter((e) => {
    const base = e.id.replace(/-(?:\d{4}-\d{2}-\d{2}|\d{8})$/, '');
    return base === e.id || !ids.has(base);
  });
}

/** 去掉版本号后的产品线，如 claude-opus-4-1 与 claude-opus-5-6 同为 claude+opus */
function lineOf(id: string): string {
  const words = (id.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter((w) => !GENERIC_WORDS.has(w));
  return [...new Set(words)].sort().join('+');
}

function versionOf(id: string): number {
  const m = /(\d+)(?:[.-](\d{1,2})(?!\d))?/.exec(id.replace(/\d{4}-\d{2}-\d{2}|\d{8}|\d+b\b/gi, ''));
  return m ? Number(m[1]) * 100 + Number(m[2] ?? 0) : 0;
}

/** 与 like 同一产品线里最新的型号；正式版优先于预览版 */
export function newestInLine(like: string, models: readonly ModelEntry[]): string | null {
  const line = lineOf(like);
  const sorted = models
    .filter((m) => lineOf(m.id) === line)
    .sort(
      (a, b) =>
        Number(UNSTABLE.test(a.id)) - Number(UNSTABLE.test(b.id)) || b.created - a.created || versionOf(b.id) - versionOf(a.id),
    );
  return sorted[0]?.id ?? null;
}

/** 选 auto 时实际用哪个：按各家「写作够用、价格适中」的产品线取最新一代 */
export function pickAutoModel(config: LlmConfig, models: readonly ModelEntry[]): string | null {
  for (const line of LLM_PROVIDER_PRESETS[config.providerPreset].autoLines ?? []) {
    const hit = newestInLine(line, models);
    if (hit) return hit;
  }
  // 本机 Ollama 没有价格问题，直接用最近装的那个；付费接口认不出产品线时宁可让用户选，不擅自用贵的
  return config.providerPreset === 'ollama' ? ([...models].sort((a, b) => b.created - a.created)[0]?.id ?? null) : null;
}

export async function fetchApiModels(config: LlmConfig): Promise<ModelEntry[]> {
  const preset = config.providerPreset;
  const key = config.apiKey.trim();
  const base = (config.baseUrl.trim() || LLM_PROVIDER_PRESETS[preset].baseUrl).replace(/\/(?:messages)?\/*$/, '').replace(/\/+$/, '');
  const native = preset === 'gemini' && !/\/openai$/i.test(base);
  const query = native ? '?pageSize=1000' : preset === 'anthropic' ? '?limit=1000' : preset === 'siliconflow' ? '?sub_type=chat' : '';
  const headers: Record<string, string> = native
    ? { 'x-goog-api-key': key }
    : preset === 'anthropic'
      ? { 'x-api-key': key, 'anthropic-version': '2023-06-01' }
      : key
        ? { Authorization: `Bearer ${key}` }
        : {};
  try {
    const httpFetch = await resolveHttpFetch();
    const res = await httpFetch(`${base}/models${query}`, { method: 'GET', headers, signal: AbortSignal.timeout(15000) });
    const payload: unknown = await res.json().catch(() => null);
    if (!res.ok) throw new Error(extractUpstreamError(payload, res.status, key));
    return parseModelList(payload);
  } catch (err: unknown) {
    throw new Error(`没能从厂商取到型号名单：${redactSecret(err instanceof Error ? err.message : '网络异常', key)}`);
  }
}

async function listAgyModels(): Promise<string[]> {
  const binary = await resolveCliBinary('agy');
  if (!binary) return [];
  const res = await runCliProcess(binary, ['models'], { timeoutMs: 20000 });
  return res.stdout.split('\n').flatMap((line) => /^([a-z0-9][\w.-]*)\t/i.exec(line)?.[1] ?? []);
}

/** Codex 自己会定期把会员可用型号写进这个缓存文件 */
export async function listCodexModels(): Promise<string[]> {
  const { env } = getPlatform();
  const home = env.get('CODEX_HOME') || path.join(env.homeDir, '.codex');
  try {
    const parsed: unknown = JSON.parse(await getPlatform().fs.readText(path.join(home, 'models_cache.json')));
    const models = isRecord(parsed) && Array.isArray(parsed.models) ? parsed.models : [];
    return models.flatMap((m: unknown) => (isRecord(m) && m.visibility === 'list' && typeof m.slug === 'string' ? [m.slug] : []));
  } catch {
    return [];
  }
}

export async function listCliModels(preset: LlmConfig['providerPreset']): Promise<ProviderModelList> {
  const live = preset === 'gemini-oauth' ? await listAgyModels() : preset === 'openai-oauth' ? await listCodexModels() : [];
  return { models: live };
}
