import {
  DEFAULT_COMFYUI_CONFIG,
  DEFAULT_FANQIE_CATEGORY_URL,
  DEFAULT_FANQIE_RANKING_URL,
  DEFAULT_FANQIE_SEARCH_URL,
  DEFAULT_PUBLISH_CONFIG,
  LEGACY_FANQIE_RANKING_URL,
  PREVIOUS_FANQIE_RANKING_URL,
} from '../../../shared/constants';
import type { AppSettings, ComfyUiConfig, PublishApiConfig } from '../../../shared/types';
import type { SecretCipher } from './types';
import { isRecord } from './guards';
import { cloneDefaultSettings } from './defaults';
import { decryptSecretField } from './secrets';

export function normalizePublishConfig(raw: unknown, cipher?: SecretCipher): PublishApiConfig {
  const def = DEFAULT_PUBLISH_CONFIG;
  if (!isRecord(raw)) {
    return { ...def };
  }
  const activeConnector =
    raw.activeConnector === 'webhook' ||
    raw.activeConnector === 'wordpress' ||
    raw.activeConnector === 'github'
      ? raw.activeConnector
      : def.activeConnector;
  const defaultMode =
    raw.defaultMode === 'publish' || raw.defaultMode === 'draft' || raw.defaultMode === 'schedule'
      ? raw.defaultMode
      : def.defaultMode;
  return {
    activeConnector,
    webhookUrl: typeof raw.webhookUrl === 'string' ? raw.webhookUrl.trim() : def.webhookUrl,
    webhookAuthHeader:
      typeof raw.webhookAuthHeader === 'string' && raw.webhookAuthHeader.trim().length > 0
        ? raw.webhookAuthHeader.trim()
        : def.webhookAuthHeader,
    webhookToken: decryptSecretField(
      raw.webhookToken,
      raw.webhookTokenEncrypted,
      def.webhookToken,
      cipher,
    ),
    wpSiteUrl: typeof raw.wpSiteUrl === 'string' ? raw.wpSiteUrl.trim() : def.wpSiteUrl,
    wpUsername: typeof raw.wpUsername === 'string' ? raw.wpUsername.trim() : def.wpUsername,
    wpAppPassword: decryptSecretField(
      raw.wpAppPassword,
      raw.wpAppPasswordEncrypted,
      def.wpAppPassword,
      cipher,
    ),
    wpCategoryId: typeof raw.wpCategoryId === 'string' ? raw.wpCategoryId.trim() : def.wpCategoryId,
    githubOwner: typeof raw.githubOwner === 'string' ? raw.githubOwner.trim() : def.githubOwner,
    githubRepo: typeof raw.githubRepo === 'string' ? raw.githubRepo.trim() : def.githubRepo,
    githubBranch:
      typeof raw.githubBranch === 'string' && raw.githubBranch.trim().length > 0
        ? raw.githubBranch.trim()
        : def.githubBranch,
    githubDir:
      typeof raw.githubDir === 'string' && raw.githubDir.trim().length > 0
        ? raw.githubDir.trim().replace(/^\/+|\/+$/g, '')
        : def.githubDir,
    githubToken: decryptSecretField(
      raw.githubToken,
      raw.githubTokenEncrypted,
      def.githubToken,
      cipher,
    ),
    defaultMode,
    minWordCountGate:
      typeof raw.minWordCountGate === 'number' && Number.isFinite(raw.minWordCountGate)
        ? Math.min(10000, Math.max(0, Math.round(raw.minWordCountGate)))
        : def.minWordCountGate,
    maxAiScoreGate:
      typeof raw.maxAiScoreGate === 'number' && Number.isFinite(raw.maxAiScoreGate)
        ? Math.min(100, Math.max(10, Math.round(raw.maxAiScoreGate)))
        : def.maxAiScoreGate,
    autoCleanFormat:
      typeof raw.autoCleanFormat === 'boolean' ? raw.autoCleanFormat : def.autoCleanFormat,
    indentParagraphs:
      typeof raw.indentParagraphs === 'boolean' ? raw.indentParagraphs : def.indentParagraphs,
    defaultAuthorNote:
      typeof raw.defaultAuthorNote === 'string' ? raw.defaultAuthorNote : def.defaultAuthorNote,
  };
}

export function normalizeComfyUiConfig(raw: unknown, cipher?: SecretCipher): ComfyUiConfig {
  const def = DEFAULT_COMFYUI_CONFIG;
  if (!isRecord(raw)) {
    return { ...def };
  }
  const activePresetId =
    raw.activePresetId === 'flux-storyboard-i2v' ||
    raw.activePresetId === 'sdxl-anime-drama' ||
    raw.activePresetId === 'wan22-t2v' ||
    raw.activePresetId === 'wan21-i2v' ||
    raw.activePresetId === 'custom-json'
      ? raw.activePresetId
      : def.activePresetId;
  const aspectRatio =
    raw.aspectRatio === '9:16' || raw.aspectRatio === '16:9' || raw.aspectRatio === '3:4'
      ? raw.aspectRatio
      : def.aspectRatio;
  const visualStyle =
    raw.visualStyle === 'cinematic-live' ||
    raw.visualStyle === 'guofeng-anime' ||
    raw.visualStyle === 'cyberpunk-3d' ||
    raw.visualStyle === 'dark-suspense' ||
    raw.visualStyle === 'urban-romance'
      ? raw.visualStyle
      : def.visualStyle;

  return {
    serverUrl:
      typeof raw.serverUrl === 'string' && raw.serverUrl.trim().length > 0
        ? raw.serverUrl.trim()
        : def.serverUrl,
    authHeader:
      typeof raw.authHeader === 'string' && raw.authHeader.trim().length > 0
        ? raw.authHeader.trim()
        : def.authHeader,
    authToken: decryptSecretField(raw.authToken, raw.authTokenEncrypted, def.authToken, cipher),
    activePresetId,
    customWorkflowJson:
      typeof raw.customWorkflowJson === 'string' ? raw.customWorkflowJson : def.customWorkflowJson,
    checkpointName:
      typeof raw.checkpointName === 'string' && raw.checkpointName.trim().length > 0
        ? raw.checkpointName.trim()
        : def.checkpointName,
    unetName:
      typeof raw.unetName === 'string' && raw.unetName.trim().length > 0
        ? raw.unetName.trim()
        : def.unetName,
    aspectRatio,
    visualStyle,
    steps:
      typeof raw.steps === 'number' && Number.isFinite(raw.steps)
        ? Math.min(80, Math.max(4, Math.round(raw.steps)))
        : def.steps,
    cfg:
      typeof raw.cfg === 'number' && Number.isFinite(raw.cfg)
        ? Math.min(20, Math.max(1, Number(raw.cfg.toFixed(1))))
        : def.cfg,
    fps:
      typeof raw.fps === 'number' && Number.isFinite(raw.fps)
        ? Math.min(30, Math.max(12, Math.round(raw.fps)))
        : def.fps,
    videoFrames:
      typeof raw.videoFrames === 'number' && Number.isFinite(raw.videoFrames)
        ? Math.min(161, Math.max(17, Math.round(raw.videoFrames)))
        : def.videoFrames,
    ttsVoice:
      typeof raw.ttsVoice === 'string' && raw.ttsVoice.trim().length > 0
        ? raw.ttsVoice.trim()
        : def.ttsVoice,
    ttsRate:
      typeof raw.ttsRate === 'number' && Number.isFinite(raw.ttsRate)
        ? Math.min(280, Math.max(120, Math.round(raw.ttsRate)))
        : def.ttsRate,
    enableSubtitleBurn:
      typeof raw.enableSubtitleBurn === 'boolean'
        ? raw.enableSubtitleBurn
        : def.enableSubtitleBurn,
    pollTimeoutSec:
      typeof raw.pollTimeoutSec === 'number' && Number.isFinite(raw.pollTimeoutSec)
        ? Math.min(1800, Math.max(30, Math.round(raw.pollTimeoutSec)))
        : def.pollTimeoutSec,
  };
}

export function normalizeSettings(raw: unknown, cipher?: SecretCipher): AppSettings {
  const defaults = cloneDefaultSettings();
  if (!isRecord(raw)) {
    return defaults;
  }
  const rawLlm = isRecord(raw.llm) ? raw.llm : {};
  const rawFanqie = isRecord(raw.fanqie) ? raw.fanqie : {};

  let resolvedApiKey = typeof rawLlm.apiKey === 'string' ? rawLlm.apiKey : defaults.llm.apiKey;
  if (
    typeof rawLlm.apiKeyEncrypted === 'string' &&
    rawLlm.apiKeyEncrypted.length > 0 &&
    cipher?.isAvailable()
  ) {
    try {
      resolvedApiKey = cipher.decrypt(rawLlm.apiKeyEncrypted);
    } catch {
      resolvedApiKey = '';
    }
  }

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
      : defaults.llm.providerPreset;

  const rawAppearance = isRecord(raw.appearance) ? raw.appearance : {};
  const theme =
    rawAppearance.theme === 'daylight' ||
    rawAppearance.theme === 'warm-paper' ||
    rawAppearance.theme === 'mint-eye' ||
    rawAppearance.theme === 'sakura-rose' ||
    rawAppearance.theme === 'twilight' ||
    rawAppearance.theme === 'obsidian'
      ? rawAppearance.theme
      : defaults.appearance?.theme ?? 'daylight';
  const accent =
    rawAppearance.accent === 'theme-default' ||
    rawAppearance.accent === 'orange' ||
    rawAppearance.accent === 'sky' ||
    rawAppearance.accent === 'emerald' ||
    rawAppearance.accent === 'rose' ||
    rawAppearance.accent === 'violet' ||
    rawAppearance.accent === 'amber'
      ? rawAppearance.accent
      : defaults.appearance?.accent ?? 'theme-default';

  return {
    llm: {
      providerPreset,
      baseUrl: typeof rawLlm.baseUrl === 'string' ? rawLlm.baseUrl : defaults.llm.baseUrl,
      apiKey: resolvedApiKey,
      model: typeof rawLlm.model === 'string' ? rawLlm.model : defaults.llm.model,
      temperature:
        typeof rawLlm.temperature === 'number' && Number.isFinite(rawLlm.temperature)
          ? Math.min(2, Math.max(0, rawLlm.temperature))
          : defaults.llm.temperature,
      timeoutMs:
        typeof rawLlm.timeoutMs === 'number' && Number.isFinite(rawLlm.timeoutMs)
          ? Math.min(300000, Math.max(1000, Math.round(rawLlm.timeoutMs)))
          : defaults.llm.timeoutMs,
    },
    fanqie: {
      rankingApiTemplate:
        typeof rawFanqie.rankingApiTemplate === 'string' && rawFanqie.rankingApiTemplate.trim().length > 0
          ? rawFanqie.rankingApiTemplate.trim() === LEGACY_FANQIE_RANKING_URL ||
            rawFanqie.rankingApiTemplate.trim() === PREVIOUS_FANQIE_RANKING_URL
            ? DEFAULT_FANQIE_RANKING_URL
            : rawFanqie.rankingApiTemplate.trim()
          : defaults.fanqie.rankingApiTemplate,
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
          : defaults.fanqie.timeoutMs,
      minIntervalMs:
        typeof rawFanqie.minIntervalMs === 'number' && Number.isFinite(rawFanqie.minIntervalMs)
          ? Math.min(30000, Math.max(0, Math.round(rawFanqie.minIntervalMs)))
          : defaults.fanqie.minIntervalMs,
      enableOfflineFallback:
        typeof rawFanqie.enableOfflineFallback === 'boolean'
          ? rawFanqie.enableOfflineFallback
          : defaults.fanqie.enableOfflineFallback,
    },
    appearance: {
      theme,
      accent,
    },
    publishing: normalizePublishConfig(raw.publishing, cipher),
    comfyui: normalizeComfyUiConfig(raw.comfyui, cipher),
  };
}
