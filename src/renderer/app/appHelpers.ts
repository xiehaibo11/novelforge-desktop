import { LLM_PROVIDER_PRESETS, THEME_PRESETS } from '@shared/constants';
import type { AccentColorId, AppSettings, AppThemeId } from '@shared/types';

export function applyDocumentTheme(themeId: AppThemeId, accentId: AccentColorId): void {
  const preset = THEME_PRESETS.find((item) => item.id === themeId) ?? THEME_PRESETS[0];
  const root = document.documentElement;
  root.dataset.theme = preset.id;
  root.dataset.themeMode = preset.mode;
  if (accentId && accentId !== 'theme-default') {
    root.dataset.accent = accentId;
  } else {
    delete root.dataset.accent;
  }
}

export function isLlmReady(settings: AppSettings): boolean {
  const preset = settings.llm.providerPreset;
  if (preset === 'openai-oauth' || preset === 'claude-code' || preset === 'gemini-oauth') {
    return true;
  }
  const presetMeta = LLM_PROVIDER_PRESETS[preset];
  const baseUrl = settings.llm.baseUrl.trim() || presetMeta?.baseUrl || '';
  const model = settings.llm.model.trim() || presetMeta?.defaultModel || '';
  if (!baseUrl || !model) {
    return false;
  }
  try {
    const parsed = new URL(baseUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
  } catch {
    return false;
  }
  if (preset === 'ollama') {
    return true;
  }
  return settings.llm.apiKey.trim().length > 0;
}

export function getLlmStatusBadgeText(settings: AppSettings): string {
  const preset = settings.llm.providerPreset;
  if (preset === 'openai-oauth') {
    return `OpenAI 会员 (${settings.llm.model || 'auto'})`;
  }
  if (preset === 'claude-code') {
    return `Claude 会员 (${settings.llm.model || 'sonnet'})`;
  }
  if (preset === 'gemini-oauth') {
    return `Google 会员 (${settings.llm.model || 'auto'})`;
  }
  const shortLabel = LLM_PROVIDER_PRESETS[preset]?.shortLabel ?? 'LLM';
  return `${shortLabel}: ${settings.llm.model || '未命名'}`;
}
