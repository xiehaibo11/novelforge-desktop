import type { Dispatch, SetStateAction } from 'react';
import type { ReactElement } from 'react';
import { AlertCircle, CheckCircle2, Cpu, Plug, Save, ShieldCheck } from 'lucide-react';
import type { AppSettings, CliAuthProvider, CliProviderAuthStatus, LlmProviderPreset } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { cn } from '../ui/cn';
import type { ConnectionTestResult } from './settingsTypes';
import { LlmConfigPanel } from './LlmConfigPanel';
import { LlmProviderPicker } from './LlmProviderPicker';

export interface LlmSectionProps {
  readonly draft: AppSettings;
  readonly setDraft: Dispatch<SetStateAction<AppSettings>>;
  readonly cliAuthMap: Partial<Record<CliAuthProvider, CliProviderAuthStatus>>;
  readonly cliAuthLoading: CliAuthProvider | null;
  readonly cliLoggingIn: CliAuthProvider | null;
  readonly showApiKey: boolean;
  readonly setShowApiKey: Dispatch<SetStateAction<boolean>>;
  readonly showAdvancedEndpoint: boolean;
  readonly setShowAdvancedEndpoint: Dispatch<SetStateAction<boolean>>;
  readonly testing: boolean;
  readonly testResult: ConnectionTestResult | null;
  readonly saving: boolean;
  readonly handleSelectPreset: (preset: LlmProviderPreset) => void;
  readonly refreshCliAuth: (provider: CliAuthProvider) => Promise<void>;
  readonly handleCliLogin: (provider: CliAuthProvider) => Promise<void>;
  readonly handleCliLogout: (provider: CliAuthProvider) => Promise<void>;
  readonly handleTestConnection: () => Promise<void>;
  readonly handleSaveSettings: () => Promise<void>;
}

export function LlmSection({
  draft,
  setDraft,
  cliAuthMap,
  cliAuthLoading,
  cliLoggingIn,
  showApiKey,
  setShowApiKey,
  showAdvancedEndpoint,
  setShowAdvancedEndpoint,
  testing,
  testResult,
  saving,
  handleSelectPreset,
  refreshCliAuth,
  handleCliLogin,
  handleCliLogout,
  handleTestConnection,
  handleSaveSettings,
}: LlmSectionProps): ReactElement {
  return (
    <section className="bg-surface border border-border rounded-2xl p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-border/80">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-cyber/15 border border-cyber/30 flex items-center justify-center shrink-0">
            <Cpu className="w-4 h-4 text-cyber-ink" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              大模型接入配置（支持会员免 Key 登录 · 官方 API 预配好仅需填密钥）
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              OpenAI (Codex)、Claude Code 与 Google (Antigravity) 均可直接使用会员账号免 Key 登录；Gemini / Claude / OpenAI / DeepSeek 接口已内置配好，只需粘贴密钥即可。
            </p>
          </div>
        </div>

        <Badge tone="success" size="sm" className="px-2.5 py-1 rounded-lg font-normal">
          <ShieldCheck className="w-3.5 h-3.5" />
          密钥加密保存在本机，钥匙存在 macOS 钥匙串 · 导出自动脱敏
        </Badge>
      </div>
      <LlmProviderPicker draft={draft} cliAuthMap={cliAuthMap} handleSelectPreset={handleSelectPreset} />

      <LlmConfigPanel
        draft={draft}
        setDraft={setDraft}
        cliAuthMap={cliAuthMap}
        cliAuthLoading={cliAuthLoading}
        cliLoggingIn={cliLoggingIn}
        showApiKey={showApiKey}
        setShowApiKey={setShowApiKey}
        showAdvancedEndpoint={showAdvancedEndpoint}
        setShowAdvancedEndpoint={setShowAdvancedEndpoint}
        refreshCliAuth={refreshCliAuth}
        handleCliLogin={handleCliLogin}
        handleCliLogout={handleCliLogout}
      />

      {/* 测试连接 + 保存 */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/70">
        <div className="flex items-center gap-2.5">
          <Button variant="tinted" size="md" onClick={() => void handleTestConnection()} disabled={testing}>
            {testing ? <Spinner /> : <Plug className="w-3.5 h-3.5" />}
            {testing ? '正在测试连通性…' : '测试连接'}
          </Button>

          <Button variant="primary" size="md" onClick={() => void handleSaveSettings()} disabled={saving} className="px-4">
            {saving ? <Spinner /> : <Save className="w-3.5 h-3.5" />}
            保存配置
          </Button>
        </div>

        <span className="text-[11px] text-slate-500">
          测试连接直接使用当前表单中的未保存参数，验证通过后再保存即可。
        </span>
      </div>

      {testResult && (
        <div
          role="status"
          className={cn(
            'p-4 rounded-xl border text-xs space-y-2',
            testResult.ok ? 'bg-success/10 border-success/35' : 'bg-danger/10 border-danger/35',
          )}
        >
          {testResult.ok ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-success">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  连通性验证通过
                </span>
                <div className="flex items-center gap-3 font-mono tabular-nums">
                  <span>模型：{testResult.model}</span>
                  <span>延迟：{testResult.latencyMs} ms</span>
                </div>
              </div>
              {testResult.preview && (
                <p className="p-2.5 rounded-lg bg-canvas/70 border border-success/20 text-slate-200 leading-relaxed">
                  回复预览：{testResult.preview}
                </p>
              )}
            </>
          ) : (
            <div className="flex items-start gap-2 text-danger">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">模型连接测试未通过</p>
                <p className="mt-0.5">{testResult.errorMessage}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
