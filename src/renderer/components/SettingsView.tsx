import { useState } from 'react';
import type { ReactElement } from 'react';
import { Loader2, Save } from 'lucide-react';
import { useMountedRef } from '@renderer/hooks/useMountedRef';
import {
  DEFAULT_FANQIE_CATEGORY_URL,
  DEFAULT_FANQIE_RANKING_URL,
  DEFAULT_FANQIE_SEARCH_URL,
  DEFAULT_SETTINGS,
  LLM_PROVIDER_PRESETS,
  THEME_PRESETS,
} from '@shared/constants';
import type { DesktopApi } from '@shared/ipc';
import type {
  AccentColorId,
  AppSettings,
  AppThemeId,
  AppearanceConfig,
  LlmProviderPreset,
} from '@shared/types';
import { AppearanceSection } from './settings/AppearanceSection';
import { DataStorageSection } from './settings/DataStorageSection';
import { FanqieSection } from './settings/FanqieSection';
import { LlmSection } from './settings/LlmSection';
import { SkillsSection } from './settings/SkillsSection';
import { isCliPreset } from './settings/settingsHelpers';
import { useDataDirActions } from './settings/useDataDirActions';
import { useCliAuth } from './settings/useCliAuth';
import { useConnectionTest, useSettingsSave } from './settings/useSettingsActions';
import { useSettingsDraft } from './settings/useSettingsDraft';
import { useSkillSettingsActions } from './settings/useSkillSettingsActions';

export interface SettingsViewProps {
  api: DesktopApi;
  settings: AppSettings;
  dataDir: string;
  onSettingsSaved: (settings: AppSettings) => void;
  onQuickAppearanceChange: (patch: Partial<AppearanceConfig>) => Promise<void>;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export function SettingsView({
  api,
  settings,
  dataDir,
  onSettingsSaved,
  onQuickAppearanceChange,
  onNotify,
}: SettingsViewProps): ReactElement {
  const isMountedRef = useMountedRef();
  const { cliAuthMap, cliAuthLoading, cliLoggingIn, refreshCliAuth, handleCliLogin, handleCliLogout } =
    useCliAuth(api, isMountedRef, onNotify);
  const { draft, setDraft, isDirty } = useSettingsDraft(settings);
  const skillCtrl = useSkillSettingsActions({
    api,
    isMountedRef,
    draft,
    setDraft,
    onSettingsSaved,
    onNotify,
  });
  const [showApiKey, setShowApiKey] = useState<boolean>(false);
  const { testing, testResult, setTestResult, handleTestConnection } = useConnectionTest(
    api,
    isMountedRef,
    draft,
    onNotify,
  );
  const { saving, handleSaveSettings } = useSettingsSave(
    api,
    isMountedRef,
    draft,
    setDraft,
    onSettingsSaved,
    onNotify,
  );
  const { openingDir, copiedPath, handleOpenDataDir, handleCopyDataDir } = useDataDirActions(
    api,
    isMountedRef,
    dataDir,
    onNotify,
  );
  const [showAdvancedEndpoint, setShowAdvancedEndpoint] = useState<boolean>(false);

  const currentThemeId: AppThemeId = settings.appearance?.theme ?? 'daylight';
  const currentAccentId: AccentColorId = settings.appearance?.accent ?? 'theme-default';
  const currentThemeMeta =
    THEME_PRESETS.find((item) => item.id === currentThemeId) ?? THEME_PRESETS[0];

  function handleSelectPreset(preset: LlmProviderPreset): void {
    const presetConfig = LLM_PROVIDER_PRESETS[preset];
    setTestResult(null);
    setShowAdvancedEndpoint(preset === 'custom' || preset === 'ollama');
    setDraft((prev) => {
      // 切到不同的非 CLI 预设时清空旧厂商的 API Key，避免被发给新厂商；切供应商时一并清空精修专用模型
      const presetChanged = prev.llm.providerPreset !== preset;
      const clearKey = presetChanged && !isCliPreset(preset);
      const { deAiModel: _oldDeAi, ...restLlm } = prev.llm;
      return {
        ...prev,
        llm: {
          ...restLlm,
          providerPreset: preset,
          apiKey: clearKey ? '' : prev.llm.apiKey,
          baseUrl: preset === 'custom' ? prev.llm.baseUrl : presetConfig.baseUrl,
          model: preset === 'custom' ? prev.llm.model : presetConfig.defaultModel,
          ...(!presetChanged && prev.llm.deAiModel ? { deAiModel: prev.llm.deAiModel } : {}),
        },
      };
    });
    if (isCliPreset(preset)) {
      void refreshCliAuth(preset);
    }
  }

  function handleResetFanqieDefaults(): void {
    setDraft((prev) => ({
      ...prev,
      fanqie: {
        ...DEFAULT_SETTINGS.fanqie,
        rankingApiTemplate: DEFAULT_FANQIE_RANKING_URL,
        categoryApiTemplate: DEFAULT_FANQIE_CATEGORY_URL,
        searchApiTemplate: DEFAULT_FANQIE_SEARCH_URL,
      },
    }));
    onNotify('已恢复全部三类番茄公开接口默认模板，记得点击「保存配置」生效', 'info');
  }
  return (
    <div className="p-6 max-w-[1160px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-100">
              外观主题与接口配置
            </h1>
            {isDirty && (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                有未保存更改
              </span>
            )}
          </div>
          <p className="text-sm text-slate-400 mt-1">
            自由切换浅色护眼与深色主题配色，并配置 OpenAI 兼容大模型、番茄抓取参数与本地存储目录。
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleSaveSettings()}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/25 transition-colors disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          保存配置
        </button>
      </div>

      {/* Section 0: Appearance & Theme Studio */}
      <AppearanceSection
        currentThemeId={currentThemeId}
        currentAccentId={currentAccentId}
        currentThemeMeta={currentThemeMeta}
        onQuickAppearanceChange={onQuickAppearanceChange}
        onNotify={onNotify}
      />

      {/* Section 1: Multi-Provider LLM (Membership Login + Pre-Configured API Key) */}
      <LlmSection
        draft={draft}
        setDraft={setDraft}
        cliAuthMap={cliAuthMap}
        cliAuthLoading={cliAuthLoading}
        cliLoggingIn={cliLoggingIn}
        showApiKey={showApiKey}
        setShowApiKey={setShowApiKey}
        showAdvancedEndpoint={showAdvancedEndpoint}
        setShowAdvancedEndpoint={setShowAdvancedEndpoint}
        testing={testing}
        testResult={testResult}
        saving={saving}
        handleSelectPreset={handleSelectPreset}
        refreshCliAuth={refreshCliAuth}
        handleCliLogin={handleCliLogin}
        handleCliLogout={handleCliLogout}
        handleTestConnection={handleTestConnection}
        handleSaveSettings={handleSaveSettings}
      />

      {/* Section 2: Creator Skills & Custom Skill Rules */}
      <SkillsSection ctrl={skillCtrl} onNotify={onNotify} />

      {/* Section 3: Fanqie API Scraping Config */}
      <FanqieSection
        draft={draft}
        setDraft={setDraft}
        handleResetFanqieDefaults={handleResetFanqieDefaults}
      />

      {/* Section 3: Local Data Storage */}
      <DataStorageSection
        dataDir={dataDir}
        copiedPath={copiedPath}
        openingDir={openingDir}
        handleCopyDataDir={handleCopyDataDir}
        handleOpenDataDir={handleOpenDataDir}
      />
    </div>
  );
}
