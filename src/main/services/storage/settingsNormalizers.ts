// 应用设置总归一化入口：组合 LLM、番茄抓取、主题外观、发布连接器、ComfyUI 与创作技能库配置。
import {
  DEFAULT_FANQIE_CATEGORY_URL,
  DEFAULT_FANQIE_RANKING_URL,
  DEFAULT_FANQIE_SEARCH_URL,
  LEGACY_FANQIE_RANKING_URL,
  PREVIOUS_FANQIE_RANKING_URL,
} from '../../../shared/constants';
import type { AppSettings, AppearanceConfig, FanqieApiConfig, LlmConfig } from '../../../shared/types';
import { normalizeComfyUiConfig, normalizePublishConfig } from './connectorSettingsNormalizers';
import { cloneDefaultSettings } from './defaults';
import { isRecord } from './guards';
import { decryptSecretField } from './secrets';
import { normalizeSkillSettings } from './skillSettingsNormalizer';
import type { SecretCipher } from './types';

export { normalizeComfyUiConfig, normalizePublishConfig } from './connectorSettingsNormalizers';

async function normalizeLlmSettings(
  rawLlm: Record<string, unknown>,
  defaults: LlmConfig,
  cipher?: SecretCipher,
): Promise<LlmConfig> {
  const resolvedApiKey = await decryptSecretField(rawLlm.apiKey, rawLlm.apiKeyEncrypted, defaults.apiKey, cipher);
  const providerPreset =
    rawLlm.providerPreset === 'openai-oauth' ||
    rawLlm.providerPreset === 'claude-code' ||
    rawLlm.providerPreset === 'gemini-oauth' ||
    rawLlm.providerPreset === 'gemini' ||
    rawLlm.providerPreset === 'anthropic' ||
    rawLlm.providerPreset === 'deepseek' ||
    rawLlm.providerPreset === 'openai' ||
    rawLlm.providerPreset === 'siliconflow' ||
    rawLlm.providerPreset === 'ollama' ||
    rawLlm.providerPreset === 'custom'
      ? rawLlm.providerPreset
      : defaults.providerPreset;

  const deAiModel = typeof rawLlm.deAiModel === 'string' ? rawLlm.deAiModel.trim() : '';

  return {
    providerPreset,
    baseUrl: typeof rawLlm.baseUrl === 'string' ? rawLlm.baseUrl : defaults.baseUrl,
    apiKey: resolvedApiKey,
    model: typeof rawLlm.model === 'string' ? rawLlm.model : defaults.model,
    ...(deAiModel.length > 0 ? { deAiModel } : {}),
    temperature:
      typeof rawLlm.temperature === 'number' && Number.isFinite(rawLlm.temperature)
        ? Math.min(2, Math.max(0, rawLlm.temperature))
        : defaults.temperature,
    timeoutMs:
      typeof rawLlm.timeoutMs === 'number' && Number.isFinite(rawLlm.timeoutMs)
        ? Math.min(300000, Math.max(1000, Math.round(rawLlm.timeoutMs)))
        : defaults.timeoutMs,
  };
}

function normalizeFanqieSettings(rawFanqie: Record<string, unknown>, defaults: FanqieApiConfig): FanqieApiConfig {
  const rawRank = typeof rawFanqie.rankingApiTemplate === 'string' ? rawFanqie.rankingApiTemplate.trim() : '';
  return {
    rankingApiTemplate:
      rawRank.length > 0
        ? rawRank === LEGACY_FANQIE_RANKING_URL || rawRank === PREVIOUS_FANQIE_RANKING_URL
          ? DEFAULT_FANQIE_RANKING_URL
          : rawRank
        : defaults.rankingApiTemplate,
    categoryApiTemplate:
      typeof rawFanqie.categoryApiTemplate === 'string' && rawFanqie.categoryApiTemplate.trim().length > 0
        ? rawFanqie.categoryApiTemplate.trim()
        : DEFAULT_FANQIE_CATEGORY_URL,
    searchApiTemplate:
      typeof rawFanqie.searchApiTemplate === 'string' && rawFanqie.searchApiTemplate.trim().length > 0
        ? rawFanqie.searchApiTemplate.trim()
        : DEFAULT_FANQIE_SEARCH_URL,
    timeoutMs:
      typeof rawFanqie.timeoutMs === 'number' && Number.isFinite(rawFanqie.timeoutMs)
        ? Math.min(60000, Math.max(1000, Math.round(rawFanqie.timeoutMs)))
        : defaults.timeoutMs,
    minIntervalMs:
      typeof rawFanqie.minIntervalMs === 'number' && Number.isFinite(rawFanqie.minIntervalMs)
        ? Math.min(30000, Math.max(0, Math.round(rawFanqie.minIntervalMs)))
        : defaults.minIntervalMs,
    enableOfflineFallback:
      typeof rawFanqie.enableOfflineFallback === 'boolean'
        ? rawFanqie.enableOfflineFallback
        : defaults.enableOfflineFallback,
  };
}

function normalizeAppearance(rawApp: Record<string, unknown>, defaults?: AppearanceConfig): AppearanceConfig {
  const theme =
    rawApp.theme === 'daylight' ||
    rawApp.theme === 'warm-paper' ||
    rawApp.theme === 'mint-eye' ||
    rawApp.theme === 'sakura-rose' ||
    rawApp.theme === 'twilight' ||
    rawApp.theme === 'obsidian'
      ? rawApp.theme
      : defaults?.theme ?? 'daylight';
  const accent =
    rawApp.accent === 'theme-default' ||
    rawApp.accent === 'orange' ||
    rawApp.accent === 'sky' ||
    rawApp.accent === 'emerald' ||
    rawApp.accent === 'rose' ||
    rawApp.accent === 'violet' ||
    rawApp.accent === 'amber'
      ? rawApp.accent
      : defaults?.accent ?? 'theme-default';
  return { theme, accent };
}

export async function normalizeSettings(raw: unknown, cipher?: SecretCipher): Promise<AppSettings> {
  const defaults = cloneDefaultSettings();
  if (!isRecord(raw)) {
    return defaults;
  }
  return {
    llm: await normalizeLlmSettings(isRecord(raw.llm) ? raw.llm : {}, defaults.llm, cipher),
    fanqie: normalizeFanqieSettings(isRecord(raw.fanqie) ? raw.fanqie : {}, defaults.fanqie),
    appearance: normalizeAppearance(isRecord(raw.appearance) ? raw.appearance : {}, defaults.appearance),
    publishing: await normalizePublishConfig(raw.publishing, cipher),
    comfyui: await normalizeComfyUiConfig(raw.comfyui, cipher),
    skills: normalizeSkillSettings(raw.skills),
  };
}
