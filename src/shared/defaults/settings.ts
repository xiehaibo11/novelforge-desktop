// 应用设置默认值：DEFAULT_SETTINGS 汇总。
import type { AppSettings } from '../types';
import { DEFAULT_COMFYUI_CONFIG } from './comfyui';
import { DEFAULT_FANQIE_CATEGORY_URL, DEFAULT_FANQIE_RANKING_URL, DEFAULT_FANQIE_SEARCH_URL } from './fanqie';
import { LLM_PROVIDER_PRESETS } from './llmProviders';
import { DEFAULT_PUBLISH_CONFIG } from './publish';
import { DEFAULT_SKILL_SETTINGS } from './skills';

export const DEFAULT_SETTINGS: AppSettings = {
  llm: {
    providerPreset: 'deepseek',
    baseUrl: LLM_PROVIDER_PRESETS.deepseek.baseUrl,
    apiKey: '',
    model: LLM_PROVIDER_PRESETS.deepseek.defaultModel,
    temperature: 0.8,
    timeoutMs: 90000,
  },
  fanqie: {
    rankingApiTemplate: DEFAULT_FANQIE_RANKING_URL,
    categoryApiTemplate: DEFAULT_FANQIE_CATEGORY_URL,
    searchApiTemplate: DEFAULT_FANQIE_SEARCH_URL,
    timeoutMs: 8000,
    minIntervalMs: 650,
    enableOfflineFallback: true,
  },
  appearance: {
    theme: 'daylight',
    accent: 'theme-default',
  },
  publishing: { ...DEFAULT_PUBLISH_CONFIG },
  comfyui: { ...DEFAULT_COMFYUI_CONFIG },
  skills: {
    customSkills: [...DEFAULT_SKILL_SETTINGS.customSkills],
    disabledBuiltinIds: [...DEFAULT_SKILL_SETTINGS.disabledBuiltinIds],
    autoLoadInChat: DEFAULT_SKILL_SETTINGS.autoLoadInChat,
  },
};
