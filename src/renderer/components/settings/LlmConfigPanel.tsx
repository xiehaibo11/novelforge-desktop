import type { Dispatch, SetStateAction } from 'react';
import type { ReactElement } from 'react';
import { CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { LLM_PROVIDER_PRESETS } from '@shared/constants';
import type { AppSettings, CliAuthProvider, CliProviderAuthStatus } from '@shared/types';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { IconButton } from '../ui/IconButton';
import { Input } from '../ui/Input';
import { CliMembershipPanel } from './CliMembershipPanel';
import { LlmTuningFields } from './LlmTuningFields';
import { ModelField } from './ModelField';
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
  const preset = draft.llm.providerPreset;
  const activeMeta = LLM_PROVIDER_PRESETS[preset];
  const cliProvider = isCliPreset(preset) ? preset : null;
  const cliStatus = cliProvider ? cliAuthMap[cliProvider] : undefined;
  const isPreconfiguredApi = !cliProvider && preset !== 'custom' && preset !== 'ollama';

  return (
    <div className="space-y-4">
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

      {/* 官方接口地址已内置，默认收起，作者只需填密钥 */}
      {isPreconfiguredApi && (
        <div className="px-3.5 py-2.5 rounded-xl bg-panel/70 border border-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
            <span className="text-slate-300 truncate">
              官方接口已配好：
              <code className="font-mono text-cyber-ink ml-1">{draft.llm.baseUrl || activeMeta.baseUrl}</code>
            </span>
          </div>
          <Button
            variant="link"
            size="xs"
            aria-expanded={showAdvancedEndpoint}
            onClick={() => setShowAdvancedEndpoint((prev) => !prev)}
            className="shrink-0"
          >
            {showAdvancedEndpoint ? '收起接口地址' : '使用中转/修改地址'}
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 接口地址：官方 API 和会员登录默认不显示 */}
        {!cliProvider && (showAdvancedEndpoint || preset === 'custom' || preset === 'ollama') && (
          <Field label="API Base URL" id="llm-base-url" className="md:col-span-2">
            <Input
              type="url"
              value={draft.llm.baseUrl}
              onChange={(e) => setDraft((prev) => ({ ...prev, llm: { ...prev.llm, baseUrl: e.target.value } }))}
              placeholder={activeMeta.baseUrl || 'https://api.openai.com/v1'}
              className="font-mono"
            />
          </Field>
        )}

        {/* 密钥：会员登录用不着 */}
        {!cliProvider && (
          <Field label={`API Key 密钥${preset === 'ollama' ? '（本地通常留空）' : '（必填）'}`} id="llm-api-key">
            <div className="relative">
              <Input
                type={showApiKey ? 'text' : 'password'}
                value={draft.llm.apiKey}
                onChange={(e) => setDraft((prev) => ({ ...prev, llm: { ...prev.llm, apiKey: e.target.value } }))}
                autoComplete="off"
                placeholder={activeMeta.keyPlaceholder}
                className="pr-10 font-mono"
              />
              <IconButton
                size="sm"
                aria-label={showApiKey ? '隐藏 API Key' : '显示 API Key'}
                onClick={() => setShowApiKey((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2"
              >
                {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </IconButton>
            </div>
          </Field>
        )}

        <ModelField wide={cliProvider !== null} draft={draft} setDraft={setDraft} />

        <LlmTuningFields cliProvider={cliProvider} draft={draft} setDraft={setDraft} />
      </div>
    </div>
  );
}
