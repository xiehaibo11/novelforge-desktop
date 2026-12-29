// 跟随厂商换代：auto 自动对应最新型号；选定的型号被停用时换成同产品线的新型号再试一次。
import type { LlmConfig, ProviderModelList } from '../../../shared/types';
import { isCliAuthPreset } from './config';
import { fetchApiModels, listCliModels, newestInLine, pickAutoModel, type ModelEntry } from './modelCatalog';

const CATALOG_TTL_MS = 6 * 60 * 60 * 1000;
const catalogs = new Map<string, { readonly at: number; readonly models: readonly ModelEntry[] }>();
/** 本次运行中确认已停用的型号 → 接替它的型号 */
const successors = new Map<string, string>();

const catalogKey = (c: LlmConfig): string => `${c.providerPreset}|${c.baseUrl.trim()}|${c.apiKey.trim()}`;

async function loadCatalog(config: LlmConfig, fresh: boolean): Promise<readonly ModelEntry[]> {
  const key = catalogKey(config);
  const hit = catalogs.get(key);
  if (!fresh && hit && Date.now() - hit.at < CATALOG_TTL_MS) return hit.models;
  const models = await fetchApiModels(config);
  catalogs.set(key, { at: Date.now(), models });
  return models;
}

/** 设置页用：总是向厂商要一份新的 */
export async function listProviderModels(config: LlmConfig): Promise<ProviderModelList> {
  if (isCliAuthPreset(config.providerPreset)) return listCliModels(config.providerPreset);
  const entries = await loadCatalog(config, true);
  const autoModel = pickAutoModel(config, entries);
  const ids = entries.map((e) => e.id);
  return autoModel ? { models: [autoModel, ...ids.filter((id) => id !== autoModel)], autoModel } : { models: ids };
}

/** 把 auto / 已停用的型号换成实际要调用的型号；自定义端点的型号名原样使用 */
export async function resolveModel(config: LlmConfig): Promise<LlmConfig> {
  const model = config.model.trim();
  if (isCliAuthPreset(config.providerPreset) || config.providerPreset === 'custom') return config;
  if (model !== '' && model !== 'auto') {
    return { ...config, model: successors.get(`${catalogKey(config)}|${model}`) ?? model };
  }
  const picked = pickAutoModel(config, await loadCatalog(config, false));
  if (!picked) throw new Error('厂商的型号换了命名，auto 认不出该用哪个。请到「主题与接口设置」点「获取最新型号」，从名单里选一个');
  return { ...config, model: picked };
}

/** 厂商明确表示这个型号没有了（区别于密钥、额度、参数错误） */
export function isModelGoneError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : '';
  if (/（404）/.test(msg)) return /model/i.test(msg);
  return /（4(?:00|10)）/.test(msg) && /model/i.test(msg) && /not (?:exist|found)|no longer|deprecated|retired|decommission|model disabled|invalid model/i.test(msg);
}

export async function withCurrentModel<T>(config: LlmConfig, run: (ready: LlmConfig) => Promise<T>): Promise<T> {
  const ready = await resolveModel(config);
  try {
    return await run(ready);
  } catch (err: unknown) {
    if (config.providerPreset === 'custom' || !isModelGoneError(err)) throw err;
    const models = (await loadCatalog(config, true).catch(() => [])).filter((m) => m.id !== ready.model);
    const next = newestInLine(ready.model, models) ?? pickAutoModel(config, models);
    if (!next) throw err;
    const reply = await run({ ...ready, model: next });
    successors.set(`${catalogKey(config)}|${ready.model}`, next);
    return reply;
  }
}

/** 新一代型号先思考再作答，思考也算在输出上限里：给足余量，否则正文会被截断 */
export function withThinkingRoom(config: LlmConfig, maxTokens?: number): number | undefined {
  const thinks = config.providerPreset === 'anthropic' || config.providerPreset === 'gemini' || config.providerPreset === 'openai';
  return thinks && maxTokens ? maxTokens * 2 + 2000 : maxTokens;
}
