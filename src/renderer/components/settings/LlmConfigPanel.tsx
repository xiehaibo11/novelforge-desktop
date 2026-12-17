import type { Dispatch, SetStateAction } from 'react';
import type { ReactElement } from 'react';
import { CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { LLM_PROVIDER_PRESETS } from '@shared/constants';
import type { AppSettings, CliAuthProvider, CliProviderAuthStatus } from '@shared/types';
import { CliMembershipPanel } from './CliMembershipPanel';
import { LlmTuningFields } from './LlmTuningFields';
import { isCliPreset } from './settingsHelpers';

export interface LlmConfigPanelProps {
  readonly draft: AppSettings;
  readonly setDraft: Dispatch<SetStateAction<AppSettings>>;
  readonly cliAuthMap: Partial<Record<CliAuthProvider, CliProviderAuthStatus>>;
  readonly cliAuthLoading: CliAuthProvider | null;
  readonly cliLoggingIn: CliAuthProvider | null;
  readonly showApiKey: boolean;
  readonly setShowApiKey: Dispatch<SetStateAction<boolean>>;
  readonly showAdvancedEndpoint: boolean;
  readonly setShowAdvancedEndpoint: Dispatch<SetStateAction<boolean>>;
  readonly refreshCliAuth: (provider: CliAuthProvider) => Promise<void>;
  readonly handleCliLogin: (provider: CliAuthProvider) => Promise<void>;
  readonly handleCliLogout: (provider: CliAuthProvider) => Promise<void>;
}

export function LlmConfigPanel({
  draft,
  setDraft,
  cliAuthMap,
  cliAuthLoading,
  cliLoggingIn,
  showApiKey,
  setShowApiKey,
  showAdvancedEndpoint,
  setShowAdvancedEndpoint,
  refreshCliAuth,
  handleCliLogin,
  handleCliLogout,
}: LlmConfigPanelProps): ReactElement {
          const activeMeta = LLM_PROVIDER_PRESETS[draft.llm.providerPreset];
          const cliProvider = isCliPreset(draft.llm.providerPreset)
            ? draft.llm.providerPreset
            : null;
          const cliStatus = cliProvider ? cliAuthMap[cliProvider] : undefined;
          const isPreconfiguredApi =
            !cliProvider &&
            draft.llm.providerPreset !== 'custom' &&
            draft.llm.providerPreset !== 'ollama';

  return (
            <div className="space-y-4">
              {/* CLI Membership Status & OAuth Controls */}
        {cliProvider && (
          <CliMembershipPanel
            cliProvider={cliProvider}
            cliStatus={cliStatus}
            cliAuthLoading={cliAuthLoading}
            cliLoggingIn={cliLoggingIn}
            refreshCliAuth={refreshCliAuth}
            handleCliLogin={handleCliLogin}
            handleCliLogout={handleCliLogout}
          />
        )}

              {/* Pre-configured API endpoint verified bar (collapsed by default so user only fills key!) */}
              {isPreconfiguredApi && (
                <div className="px-3.5 py-2.5 rounded-xl bg-panel/70 border border-border flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-slate-300 truncate">
                      官方接口已配好：
                      <code className="font-mono text-cyber ml-1">
                        {draft.llm.baseUrl || activeMeta.baseUrl}
                      </code>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAdvancedEndpoint((prev) => !prev)}
                    className="text-[11px] font-medium text-slate-400 hover:text-accent shrink-0"
                  >
                    {showAdvancedEndpoint ? '收起接口地址' : '使用中转/修改地址'}
                  </button>
                </div>
              )}

              {/* Form Fields Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Base URL: hidden by default for pre-configured APIs & CLI membership modes */}
                {!cliProvider &&
                  (showAdvancedEndpoint ||
                    draft.llm.providerPreset === 'custom' ||
                    draft.llm.providerPreset === 'ollama') && (
                    <div className="md:col-span-2">
                      <label
                        className="block text-xs font-medium text-slate-300 mb-1.5"
                        htmlFor="llm-base-url"
                      >
                        API Base URL
                      </label>
                      <input
                        id="llm-base-url"
                        type="url"
                        value={draft.llm.baseUrl}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            llm: { ...prev.llm, baseUrl: e.target.value },
                          }))
                        }
                        placeholder={activeMeta.baseUrl || 'https://api.openai.com/v1'}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70"
                      />
                    </div>
                  )}

                {/* API Key: shown only for API providers (not CLI membership login!) */}
                {!cliProvider && (
                  <div className={draft.llm.providerPreset === 'ollama' ? '' : ''}>
                    <label
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                      htmlFor="llm-api-key"
                    >
                      API Key 密钥{draft.llm.providerPreset === 'ollama' ? '（本地通常留空）' : '（必填）'}
                    </label>
                    <div className="relative">
                      <input
                        id="llm-api-key"
                        type={showApiKey ? 'text' : 'password'}
                        value={draft.llm.apiKey}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            llm: { ...prev.llm, apiKey: e.target.value },
                          }))
                        }
                        autoComplete="off"
                        placeholder={activeMeta.keyPlaceholder}
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-panel border border-border text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey((prev) => !prev)}
                        aria-label={showApiKey ? '隐藏 API Key' : '显示 API Key'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-100"
                      >
                        {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {/* Model Name + Suggested Model Quick Chips */}
                <div className={cliProvider ? 'md:col-span-2' : ''}>
                  <label
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                    htmlFor="llm-model"
                  >
                    模型名称 (Model)
                  </label>
                  <input
                    id="llm-model"
                    type="text"
                    value={draft.llm.model}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        llm: { ...prev.llm, model: e.target.value },
                      }))
                    }
                    placeholder={activeMeta.defaultModel || '输入模型名'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70"
                  />
                  {activeMeta.suggestedModels.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className="text-[11px] text-slate-400">快捷选择：</span>
                      {activeMeta.suggestedModels.map((m) => {
                        const selected = draft.llm.model.trim() === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                llm: { ...prev.llm, model: m },
                              }))
                            }
                            className={`px-2 py-0.5 rounded-md text-[11px] font-mono border transition-colors ${
                              selected
                                ? 'bg-accent/15 text-accent border-accent/50 font-semibold'
                                : 'bg-surface text-slate-300 border-border hover:border-slate-500'
                            }`}
                          >
                            {m === 'auto' ? 'auto (跟随默认)' : m}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {draft.llm.providerPreset === 'gemini-oauth' &&
                    /-(?:high|xhigh)$/i.test(draft.llm.model.trim()) && (
                      <div className="mt-2.5 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
                        <span className="flex-1 min-w-[200px]">
                          当前选用的是深度思考档位（{draft.llm.model.trim()}），写单章 4000 字时每幕可能思考超 90 秒。推荐切至极速写作档位 <code className="font-mono text-amber-100">gemini-4-neon-low</code>（约 30–45 秒/幕）。
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              llm: {
                                ...prev.llm,
                                model: 'gemini-4-neon-low',
                                timeoutMs: Math.max(prev.llm.timeoutMs, 180000),
                              },
                            }))
                          }
                          className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px] shrink-0 transition-colors"
                        >
                          一键切至 gemini-4-neon-low
                        </button>
                      </div>
                    )}
                </div>

        <LlmTuningFields cliProvider={cliProvider} draft={draft} setDraft={setDraft} />
              </div>
            </div>
  );
}
