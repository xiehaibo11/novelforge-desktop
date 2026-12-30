// 跨进程纯设置克隆与草稿规整辅助函数（消除跨视图目录相互导入）。
import {
  DEFAULT_FANQIE_CATEGORY_URL,
  DEFAULT_FANQIE_RANKING_URL,
  DEFAULT_FANQIE_SEARCH_URL,
  DEFAULT_SETTINGS,
  DEFAULT_SKILL_SETTINGS,
  LLM_PROVIDER_PRESETS,
} from './constants';
import type { AppSettings } from './schema/settings';

export function cloneAppSettings(source: AppSettings): AppSettings {
  return {
    llm: { ...source.llm },
    fanqie: { ...source.fanqie },
    appearance: {
      theme: source.appearance?.theme ?? DEFAULT_SETTINGS.appearance?.theme ?? 'daylight',
      accent: source.appearance?.accent ?? DEFAULT_SETTINGS.appearance?.accent ?? 'theme-default',
    },
    ...(source.publishing ? { publishing: { ...source.publishing } } : {}),
    ...(source.comfyui ? { comfyui: { ...source.comfyui } } : {}),
    skills: source.skills
      ? {
          customSkills: [...source.skills.customSkills],
          disabledBuiltinIds: [...source.skills.disabledBuiltinIds],
          autoLoadInChat: source.skills.autoLoadInChat,
        }
      : {
          customSkills: [...DEFAULT_SKILL_SETTINGS.customSkills],
          disabledBuiltinIds: [...DEFAULT_SKILL_SETTINGS.disabledBuiltinIds],
          autoLoadInChat: DEFAULT_SKILL_SETTINGS.autoLoadInChat,
        },
  };
}

export function normalizeDraftAppSettings(source: AppSettings): AppSettings {
  const presetMeta = LLM_PROVIDER_PRESETS[source.llm.providerPreset];
  const trimmedDeAiModel = (source.llm.deAiModel ?? '').trim();
  const { deAiModel: _omitDeAi, ...restLlm } = source.llm;
  return {
    llm: {
      ...restLlm,
      baseUrl: source.llm.baseUrl.trim() || presetMeta.baseUrl,
      apiKey: source.llm.apiKey.trim(),
      model: source.llm.model.trim() || presetMeta.defaultModel,
      ...(trimmedDeAiModel.length > 0 ? { deAiModel: trimmedDeAiModel } : {}),
      temperature: Number.isFinite(source.llm.temperature)
        ? Math.max(0, Math.min(2, source.llm.temperature))
        : DEFAULT_SETTINGS.llm.temperature,
      timeoutMs: Number.isFinite(source.llm.timeoutMs)
        ? Math.max(3000, Math.min(300000, Math.round(source.llm.timeoutMs)))
        : DEFAULT_SETTINGS.llm.timeoutMs,
    },
    fanqie: {
      ...source.fanqie,
      rankingApiTemplate: source.fanqie.rankingApiTemplate.trim() || DEFAULT_FANQIE_RANKING_URL,
      categoryApiTemplate:
        (source.fanqie.categoryApiTemplate ?? '').trim() || DEFAULT_FANQIE_CATEGORY_URL,
      searchApiTemplate:
        (source.fanqie.searchApiTemplate ?? '').trim() || DEFAULT_FANQIE_SEARCH_URL,
      timeoutMs: Number.isFinite(source.fanqie.timeoutMs)
        ? Math.max(2000, Math.min(60000, Math.round(source.fanqie.timeoutMs)))
        : DEFAULT_SETTINGS.fanqie.timeoutMs,
      minIntervalMs: Number.isFinite(source.fanqie.minIntervalMs)
        ? Math.max(500, Math.min(30000, Math.round(source.fanqie.minIntervalMs)))
        : DEFAULT_SETTINGS.fanqie.minIntervalMs,
    },
    appearance: {
      theme: source.appearance?.theme ?? 'daylight',
      accent: source.appearance?.accent ?? 'theme-default',
    },
    ...(source.publishing ? { publishing: { ...source.publishing } } : {}),
    ...(source.comfyui ? { comfyui: { ...source.comfyui } } : {}),
    ...(source.skills ? { skills: source.skills } : {}),
  };
}
