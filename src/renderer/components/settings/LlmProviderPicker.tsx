import type { ReactElement } from 'react';
import { KeyRound, UserCheck } from 'lucide-react';
import { LLM_PROVIDER_PRESETS } from '@shared/constants';
import type { AppSettings, CliAuthProvider, CliProviderAuthStatus, LlmProviderPreset } from '@shared/types';
import { API_KEY_PRESETS, MEMBERSHIP_PRESETS } from './settingsConstants';

export interface LlmProviderPickerProps {
  readonly draft: AppSettings;
  readonly cliAuthMap: Partial<Record<CliAuthProvider, CliProviderAuthStatus>>;
  readonly handleSelectPreset: (preset: LlmProviderPreset) => void;
}

export function LlmProviderPicker({
  draft,
  cliAuthMap,
  handleSelectPreset,
}: LlmProviderPickerProps): ReactElement {
  return (
    <>
        {/* Group A: Membership Login (Zero API Key) */}
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            会员账号免密钥直连（使用本机官方 CLI 会员登录态）
          </span>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {MEMBERSHIP_PRESETS.map((preset) => {
              const active = draft.llm.providerPreset === preset.id;
              const status = cliAuthMap[preset.id];
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-emerald-500/10 border-emerald-500/60 shadow-sm ring-1 ring-emerald-500/25'
                      : 'bg-panel/80 border-border hover:border-slate-500'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                      <span>{preset.shortLabel}</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-surface text-cyber border border-border">
                        {preset.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {status?.loggedIn
                        ? `✓ 已登录（${status.subscriptionType ?? '会员'}）`
                        : status && !status.installed
                          ? '未检测到本机 CLI'
                          : '点击选择并检查/登录会员'}
                    </p>
                  </div>
                  {status?.loggedIn && (
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Group B: Pre-Configured API Key Providers */}
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <KeyRound className="w-3.5 h-3.5 text-accent" />
            官方 API 接口（端点与协议均已内置配好，只需填密钥）
          </span>
          <div className="flex flex-wrap gap-2">
            {API_KEY_PRESETS.map((preset) => {
              const active = draft.llm.providerPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                    active
                      ? 'bg-cyber/15 text-cyber border-cyber/50 shadow-sm'
                      : 'bg-panel text-slate-300 border-border hover:border-slate-500'
                  }`}
                >
                  <span>{preset.shortLabel}</span>
                  {preset.badge && (
                    <span className="text-[10px] opacity-75 font-normal">· {preset.badge}</span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-400">
            {LLM_PROVIDER_PRESETS[draft.llm.providerPreset].hint}
          </p>
        </div>
    </>
  );
}
