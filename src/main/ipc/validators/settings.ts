// IPC 入参校验：应用设置与 ComfyUI 配置。

import type {
  AppSettings,
  AppearanceConfig,
  ComfyUiConfig,
  PublishApiConfig,
  SkillSettingsConfig,
} from '../../../shared/types';
import { ACCENT_COLORS, APP_THEMES, COMFY_PRESETS, DRAMA_ASPECTS, DRAMA_STYLES, LLM_PRESETS } from '../allowlists';
import { isFiniteNumber, isOneOf, isRecord } from '../guards';
import { parseSkillSettingsConfig } from './projectChat';
import { parsePublishApiConfig } from './publish';

export function parseAppSettings(raw: unknown): AppSettings | null {
  if (!isRecord(raw) || !isRecord(raw.llm) || !isRecord(raw.fanqie)) {
    return null;
  }
  const { llm, fanqie } = raw;

  if (
    !isOneOf(llm.providerPreset, LLM_PRESETS) ||
    typeof llm.baseUrl !== 'string' ||
    typeof llm.apiKey !== 'string' ||
    typeof llm.model !== 'string' ||
    (llm.deAiModel !== undefined && typeof llm.deAiModel !== 'string') ||
    !isFiniteNumber(llm.temperature) ||
    llm.temperature < 0 ||
    llm.temperature > 2 ||
    !isFiniteNumber(llm.timeoutMs) ||
    llm.timeoutMs < 1000 ||
    llm.timeoutMs > 300000
  ) {
    return null;
  }

  if (
    typeof fanqie.rankingApiTemplate !== 'string' ||
    (fanqie.categoryApiTemplate !== undefined && typeof fanqie.categoryApiTemplate !== 'string') ||
    (fanqie.searchApiTemplate !== undefined && typeof fanqie.searchApiTemplate !== 'string') ||
    !isFiniteNumber(fanqie.timeoutMs) ||
    fanqie.timeoutMs < 1000 ||
    fanqie.timeoutMs > 120000 ||
    !isFiniteNumber(fanqie.minIntervalMs) ||
    fanqie.minIntervalMs < 0 ||
    fanqie.minIntervalMs > 60000 ||
    typeof fanqie.enableOfflineFallback !== 'boolean'
  ) {
    return null;
  }

  let appearance: AppearanceConfig | undefined;
  if (raw.appearance !== undefined) {
    if (!isRecord(raw.appearance)) {
      return null;
    }
    if (
      !isOneOf(raw.appearance.theme, APP_THEMES) ||
      !isOneOf(raw.appearance.accent, ACCENT_COLORS)
    ) {
      return null;
    }
    appearance = {
      theme: raw.appearance.theme,
      accent: raw.appearance.accent,
    };
  }

  let publishing: PublishApiConfig | undefined;
  if (raw.publishing !== undefined) {
    const parsedPub = parsePublishApiConfig(raw.publishing);
    if (!parsedPub) {
      return null;
    }
    publishing = parsedPub;
  }

  let comfyui: ComfyUiConfig | undefined;
  if (raw.comfyui !== undefined) {
    const parsedComfy = parseComfyUiConfig(raw.comfyui);
    if (!parsedComfy) {
      return null;
    }
    comfyui = parsedComfy;
  }

  let skills: SkillSettingsConfig | undefined;
  if (raw.skills !== undefined) {
    const parsedSkills = parseSkillSettingsConfig(raw.skills);
    if (!parsedSkills) {
      return null;
    }
    skills = parsedSkills;
  }

  const trimmedDeAiModel = typeof llm.deAiModel === 'string' ? llm.deAiModel.trim() : '';

  return {
    llm: {
      providerPreset: llm.providerPreset,
      baseUrl: llm.baseUrl.trim(),
      apiKey: llm.apiKey.trim(),
      model: llm.model.trim(),
      ...(trimmedDeAiModel.length > 0 ? { deAiModel: trimmedDeAiModel } : {}),
      temperature: llm.temperature,
      timeoutMs: Math.floor(llm.timeoutMs),
    },
    fanqie: {
      rankingApiTemplate: fanqie.rankingApiTemplate.trim(),
      ...(typeof fanqie.categoryApiTemplate === 'string' && fanqie.categoryApiTemplate.trim().length > 0
        ? { categoryApiTemplate: fanqie.categoryApiTemplate.trim() }
        : {}),
      ...(typeof fanqie.searchApiTemplate === 'string' && fanqie.searchApiTemplate.trim().length > 0
        ? { searchApiTemplate: fanqie.searchApiTemplate.trim() }
        : {}),
      timeoutMs: Math.floor(fanqie.timeoutMs),
      minIntervalMs: Math.floor(fanqie.minIntervalMs),
      enableOfflineFallback: fanqie.enableOfflineFallback,
    },
    ...(appearance ? { appearance } : {}),
    ...(publishing ? { publishing } : {}),
    ...(comfyui ? { comfyui } : {}),
    ...(skills ? { skills } : {}),
  };
}

export function parseComfyUiConfig(raw: unknown): ComfyUiConfig | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.serverUrl !== 'string' ||
    typeof raw.authHeader !== 'string' ||
    typeof raw.authToken !== 'string' ||
    !isOneOf(raw.activePresetId, COMFY_PRESETS) ||
    typeof raw.customWorkflowJson !== 'string' ||
    typeof raw.checkpointName !== 'string' ||
    typeof raw.unetName !== 'string' ||
    !isOneOf(raw.aspectRatio, DRAMA_ASPECTS) ||
    !isOneOf(raw.visualStyle, DRAMA_STYLES) ||
    !isFiniteNumber(raw.steps) ||
    !isFiniteNumber(raw.cfg) ||
    !isFiniteNumber(raw.fps) ||
    !isFiniteNumber(raw.videoFrames) ||
    typeof raw.ttsVoice !== 'string' ||
    !isFiniteNumber(raw.ttsRate) ||
    typeof raw.enableSubtitleBurn !== 'boolean' ||
    !isFiniteNumber(raw.pollTimeoutSec)
  ) {
    return null;
  }
  return {
    serverUrl: raw.serverUrl.trim(),
    authHeader: raw.authHeader.trim() || 'Authorization',
    authToken: raw.authToken.trim(),
    activePresetId: raw.activePresetId,
    customWorkflowJson: raw.customWorkflowJson,
    checkpointName: raw.checkpointName.trim(),
    unetName: raw.unetName.trim(),
    aspectRatio: raw.aspectRatio,
    visualStyle: raw.visualStyle,
    steps: Math.min(80, Math.max(4, Math.floor(raw.steps))),
    cfg: Math.min(20, Math.max(1, Number(raw.cfg.toFixed(1)))),
    fps: Math.min(30, Math.max(12, Math.floor(raw.fps))),
    videoFrames: Math.min(161, Math.max(17, Math.floor(raw.videoFrames))),
    ttsVoice: raw.ttsVoice.trim() || 'Tingting',
    ttsRate: Math.min(280, Math.max(120, Math.floor(raw.ttsRate))),
    enableSubtitleBurn: raw.enableSubtitleBurn,
    pollTimeoutSec: Math.min(1800, Math.max(30, Math.floor(raw.pollTimeoutSec))),
  };
}
