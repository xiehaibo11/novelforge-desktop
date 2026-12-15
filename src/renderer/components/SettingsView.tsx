import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Database,
  Eye,
  EyeOff,
  FolderOpen,
  Info,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  Palette,
  Plug,
  Radar,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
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
  CliAuthProvider,
  CliProviderAuthStatus,
  LlmProviderPreset,
} from '@shared/types';

export interface SettingsViewProps {
  api: DesktopApi;
  settings: AppSettings;
  dataDir: string;
  onSettingsSaved: (settings: AppSettings) => void;
  onQuickAppearanceChange: (patch: Partial<AppearanceConfig>) => Promise<void>;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

interface ConnectionTestResult {
  ok: boolean;
  latencyMs?: number;
  model?: string;
  preview?: string;
  errorMessage?: string;
}

const MEMBERSHIP_PRESETS: ReadonlyArray<{ id: CliAuthProvider; shortLabel: string; badge: string }> = [
  { id: 'openai-oauth', shortLabel: 'OpenAI 会员 (Codex)', badge: 'ChatGPT 会员免 Key' },
  { id: 'claude-code', shortLabel: 'Claude Code 会员', badge: 'Claude Pro/Max 免 Key' },
];

const API_KEY_PRESETS: ReadonlyArray<{ id: LlmProviderPreset; shortLabel: string; badge?: string }> = [
  { id: 'gemini', shortLabel: 'Gemini API', badge: '只需填密钥' },
  { id: 'anthropic', shortLabel: 'Claude API', badge: '只需填密钥' },
  { id: 'openai', shortLabel: 'OpenAI API', badge: '只需填密钥' },
  { id: 'deepseek', shortLabel: 'DeepSeek', badge: '只需填密钥' },
  { id: 'siliconflow', shortLabel: '硅基流动' },
  { id: 'ollama', shortLabel: 'Ollama 本地' },
  { id: 'custom', shortLabel: '自定义接口' },
];

function isCliPreset(preset: LlmProviderPreset): preset is CliAuthProvider {
  return preset === 'openai-oauth' || preset === 'claude-code';
}

const URL_PLACEHOLDERS: ReadonlyArray<{ token: string; desc: string }> = [
  { token: '{limit}', desc: '单页条数' },
  { token: '{offset}', desc: '分页偏移' },
  { token: '{rankType}', desc: '榜单（10阅读/15新书/17热榜/11完结/12飙升/13口碑）' },
  { token: '{channelType}', desc: '频道（1男频/0女频/3精选）' },
];

function cloneSettings(source: AppSettings): AppSettings {
  return {
    llm: { ...source.llm },
    fanqie: { ...source.fanqie },
    appearance: {
      theme: source.appearance?.theme ?? DEFAULT_SETTINGS.appearance?.theme ?? 'daylight',
      accent: source.appearance?.accent ?? DEFAULT_SETTINGS.appearance?.accent ?? 'theme-default',
    },
  };
}

export function SettingsView({
  api,
  settings,
  dataDir,
  onSettingsSaved,
  onQuickAppearanceChange,
  onNotify,
}: SettingsViewProps): ReactElement {
  const isMountedRef = useRef<boolean>(true);
  const prevCoreRef = useRef<string>(
    JSON.stringify({ llm: settings.llm, fanqie: settings.fanqie })
  );
  const [draft, setDraft] = useState<AppSettings>(() => cloneSettings(settings));
  const [showApiKey, setShowApiKey] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [testing, setTesting] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);
  const [openingDir, setOpeningDir] = useState<boolean>(false);
  const [copiedPath, setCopiedPath] = useState<boolean>(false);
  const [showAdvancedEndpoint, setShowAdvancedEndpoint] = useState<boolean>(false);
  const [cliAuthMap, setCliAuthMap] = useState<
    Partial<Record<CliAuthProvider, CliProviderAuthStatus>>
  >({});
  const [cliAuthLoading, setCliAuthLoading] = useState<CliAuthProvider | null>(null);
  const [cliLoggingIn, setCliLoggingIn] = useState<CliAuthProvider | null>(null);

  async function refreshCliAuth(provider: CliAuthProvider): Promise<void> {
    setCliAuthLoading(provider);
    try {
      const res = await api.getCliProviderAuthStatus(provider);
      if (isMountedRef.current && res.ok) {
        setCliAuthMap((prev) => ({ ...prev, [provider]: res.data }));
      }
    } finally {
      if (isMountedRef.current) {
        setCliAuthLoading((prev) => (prev === provider ? null : prev));
      }
    }
  }

  async function handleCliLogin(provider: CliAuthProvider): Promise<void> {
    setCliLoggingIn(provider);
    onNotify(
      provider === 'claude-code'
        ? '正在唤起 Claude Code 官方浏览器会员授权…'
        : '正在唤起 OpenAI Codex 官方浏览器会员授权…',
      'info',
    );
    try {
      const res = await api.loginCliProvider(provider);
      if (!isMountedRef.current) return;
      if (res.ok) {
        setCliAuthMap((prev) => ({ ...prev, [provider]: res.data }));
        onNotify(
          res.data.loggedIn ? res.data.summary : '授权尚未完成，请完成浏览器登录后点击「刷新状态」',
          res.data.loggedIn ? 'success' : 'info',
        );
      } else {
        onNotify(`登录失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setCliLoggingIn(null);
      }
    }
  }

  async function handleCliLogout(provider: CliAuthProvider): Promise<void> {
    setCliAuthLoading(provider);
    try {
      const res = await api.logoutCliProvider(provider);
      if (!isMountedRef.current) return;
      if (res.ok) {
        setCliAuthMap((prev) => ({ ...prev, [provider]: res.data }));
        onNotify('已退出该会员账号登录', 'info');
      } else {
        onNotify(`退出失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setCliAuthLoading(null);
      }
    }
  }

  useEffect(() => {
    isMountedRef.current = true;
    // 打开设置页即探测本机 OpenAI Codex 与 Claude Code 会员登录状态
    void refreshCliAuth('openai-oauth');
    void refreshCliAuth('claude-code');
    return () => {
      isMountedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const nextCore = JSON.stringify({ llm: settings.llm, fanqie: settings.fanqie });
    if (nextCore !== prevCoreRef.current) {
      prevCoreRef.current = nextCore;
      setDraft(cloneSettings(settings));
    } else {
      setDraft((prev) => ({
        ...prev,
        appearance: {
          theme: settings.appearance?.theme ?? 'daylight',
          accent: settings.appearance?.accent ?? 'theme-default',
        },
      }));
    }
  }, [settings]);

  const isDirty =
    JSON.stringify({ llm: draft.llm, fanqie: draft.fanqie }) !==
    JSON.stringify({ llm: settings.llm, fanqie: settings.fanqie });

  const currentThemeId: AppThemeId = settings.appearance?.theme ?? 'daylight';
  const currentAccentId: AccentColorId = settings.appearance?.accent ?? 'theme-default';
  const currentThemeMeta =
    THEME_PRESETS.find((item) => item.id === currentThemeId) ?? THEME_PRESETS[0];

  function handleSelectPreset(preset: LlmProviderPreset): void {
    const presetConfig = LLM_PROVIDER_PRESETS[preset];
    setTestResult(null);
    setShowAdvancedEndpoint(preset === 'custom' || preset === 'ollama');
    setDraft((prev) => ({
      ...prev,
      llm: {
        ...prev.llm,
        providerPreset: preset,
        baseUrl: preset === 'custom' ? prev.llm.baseUrl : presetConfig.baseUrl,
        model: preset === 'custom' ? prev.llm.model : presetConfig.defaultModel,
      },
    }));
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

  function normalizeDraftSettings(source: AppSettings): AppSettings {
    const presetMeta = LLM_PROVIDER_PRESETS[source.llm.providerPreset];
    return {
      llm: {
        ...source.llm,
        baseUrl: source.llm.baseUrl.trim() || presetMeta.baseUrl,
        apiKey: source.llm.apiKey.trim(),
        model: source.llm.model.trim() || presetMeta.defaultModel,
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
    };
  }

  async function handleSaveSettings(): Promise<void> {
    setSaving(true);
    try {
      const normalized = normalizeDraftSettings(draft);

      const res = await api.saveSettings(normalized);
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        onSettingsSaved(res.data);
        setDraft(cloneSettings(res.data));
        onNotify('接口与模型配置已安全保存', 'success');
      } else {
        onNotify(`保存配置失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '保存设置时发生未知异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setSaving(false);
      }
    }
  }

  async function handleTestConnection(): Promise<void> {
    const normalized = normalizeDraftSettings(draft);
    const cliMode = isCliPreset(normalized.llm.providerPreset);
    if (!cliMode) {
      if (!normalized.llm.baseUrl || !normalized.llm.model) {
        onNotify('请先填写有效的接口地址与模型名称', 'error');
        return;
      }
      if (normalized.llm.providerPreset !== 'ollama' && !normalized.llm.apiKey) {
        onNotify('请先填写 API Key 密钥后再测试连接', 'error');
        return;
      }
    }

    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testLlmConnection(normalized);
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        setTestResult({
          ok: true,
          latencyMs: res.data.latencyMs,
          model: res.data.model,
          preview: res.data.preview,
        });
        onNotify(`模型连接成功（耗时 ${res.data.latencyMs}ms）`, 'success');
      } else {
        setTestResult({
          ok: false,
          errorMessage: res.error.message,
        });
        onNotify(`连接测试失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '测试模型连接异常';
      setTestResult({
        ok: false,
        errorMessage: message,
      });
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setTesting(false);
      }
    }
  }

  async function handleOpenDataDir(): Promise<void> {
    setOpeningDir(true);
    try {
      const res = await api.openDataDir();
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        onNotify('已在访达中打开数据目录', 'info');
      } else {
        onNotify(`无法打开数据目录：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '打开数据目录异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setOpeningDir(false);
      }
    }
  }

  async function handleCopyDataDir(): Promise<void> {
    try {
      await navigator.clipboard.writeText(dataDir);
      if (!isMountedRef.current) {
        return;
      }
      setCopiedPath(true);
      onNotify('已复制本地数据目录路径', 'info');
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedPath(false);
        }
      }, 1500);
    } catch {
      onNotify('复制路径失败', 'error');
    }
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
      <section className="bg-surface border border-border rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-border/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4 text-accent" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                外观与主题配色（即时切换 · 自动保存）
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                内置 4 款护眼浅色与 2 款深色主题，并支持 7 种主强调色自由组合；也可随时从顶部栏快速切换。
              </p>
            </div>
          </div>

          {(currentThemeId !== 'daylight' || currentAccentId !== 'theme-default') && (
            <button
              type="button"
              onClick={() => {
                void onQuickAppearanceChange({ theme: 'daylight', accent: 'theme-default' });
                onNotify('已恢复默认「晴空白昼」浅色主题', 'info');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              恢复默认浅色
            </button>
          )}
        </div>

        {/* 6 Theme Cards */}
        <div className="space-y-2.5">
          <span className="block text-xs font-medium text-slate-300">选择界面主题背景</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {THEME_PRESETS.map((preset) => {
              const selected = preset.id === currentThemeId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    void onQuickAppearanceChange({ theme: preset.id });
                    onNotify(`已切换至「${preset.label}」主题`, 'success');
                  }}
                  className={`group p-3 rounded-xl border text-left transition-all ${
                    selected
                      ? 'bg-accent/10 border-accent shadow-sm ring-1 ring-accent/30'
                      : 'bg-panel/60 border-border hover:border-slate-500'
                  }`}
                >
                  {/* Mini Desktop UI Wireframe Preview */}
                  <div
                    className="h-16 rounded-lg border border-black/10 p-2 flex gap-2 mb-2.5 overflow-hidden"
                    style={{ backgroundColor: preset.canvasHex }}
                  >
                    {/* Mini Sidebar */}
                    <div
                      className="w-10 rounded-md p-1.5 flex flex-col gap-1 border border-black/5 shrink-0"
                      style={{ backgroundColor: preset.surfaceHex }}
                    >
                      <span
                        className="h-1.5 w-full rounded-full"
                        style={{ backgroundColor: preset.accentHex }}
                      />
                      <span
                        className="h-1.5 w-4/5 rounded-full opacity-35"
                        style={{ backgroundColor: preset.mode === 'light' ? '#334155' : '#cbd5e1' }}
                      />
                      <span
                        className="h-1.5 w-3/5 rounded-full opacity-25"
                        style={{ backgroundColor: preset.mode === 'light' ? '#334155' : '#cbd5e1' }}
                      />
                    </div>
                    {/* Mini Workspace Cards */}
                    <div className="flex-1 flex flex-col gap-1.5 min-w-0">
                      <div
                        className="flex-1 rounded-md p-1.5 border border-black/5 flex items-center justify-between"
                        style={{ backgroundColor: preset.surfaceHex }}
                      >
                        <div className="flex items-center gap-1">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: preset.accentHex }}
                          />
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: preset.cyberHex }}
                          />
                        </div>
                        <span
                          className="h-2.5 w-8 rounded-full"
                          style={{ backgroundColor: preset.accentHex }}
                        />
                      </div>
                      <div
                        className="h-3.5 rounded-md border border-black/5"
                        style={{ backgroundColor: preset.panelHex }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {preset.label}
                      </span>
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-surface text-slate-400 border border-border shrink-0">
                        {preset.mode === 'light' ? (
                          <>
                            <Sun className="w-2.5 h-2.5 text-amber-500" />
                            浅色
                          </>
                        ) : (
                          <>
                            <Moon className="w-2.5 h-2.5 text-sky-400" />
                            深色
                          </>
                        )}
                      </span>
                    </div>
                    {selected && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-accent shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        启用中
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{preset.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 7 Accent Color Overrides */}
        <div className="space-y-2.5 pt-2 border-t border-border/70">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">
              主强调色自定义（按钮、高亮边框与选中态）
            </span>
            <span className="text-[11px] text-slate-400">
              当前主题默认色：
              <span className="font-mono ml-1 text-slate-200">{currentThemeMeta.accentHex}</span>
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {ACCENT_PRESETS.map((item) => {
              const selected = item.id === currentAccentId;
              const dotHex =
                item.id === 'theme-default' ? currentThemeMeta.accentHex : item.hex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    void onQuickAppearanceChange({ accent: item.id });
                    onNotify(`已应用强调色：${item.label}`, 'success');
                  }}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                    selected
                      ? 'bg-accent/15 text-accent border-accent/60 shadow-sm'
                      : 'bg-panel text-slate-300 border-border hover:border-slate-500'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full flex items-center justify-center border border-black/15 shrink-0"
                    style={{ backgroundColor: dotHex }}
                  >
                    {selected ? (
                      <Check className="w-2.5 h-2.5 text-white" />
                    ) : item.id === 'theme-default' ? (
                      <Sparkles className="w-2 h-2 text-white" />
                    ) : null}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 1: Multi-Provider LLM (Membership Login + Pre-Configured API Key) */}
      <section className="bg-surface border border-border rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-border/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyber/15 border border-cyber/30 flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4 text-cyber" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                大模型接入配置（支持会员免 Key 登录 · 官方 API 预配好仅需填密钥）
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                OpenAI (Codex) 与 Claude Code 可直接使用会员账号登录；Gemini / Claude / OpenAI / DeepSeek 接口已内置配好，只需粘贴密钥即可。
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
            safeStorage 加密落盘 · 导出自动脱敏
          </span>
        </div>

        {/* Group A: Membership Login (Zero API Key) */}
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            会员账号免密钥直连（使用本机官方 CLI 会员登录态）
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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

        {/* Dynamic Configuration Panel */}
        {(() => {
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
                <div
                  className={`p-4 rounded-xl border space-y-3 ${
                    cliStatus?.loggedIn
                      ? 'bg-emerald-500/10 border-emerald-500/35'
                      : 'bg-panel/80 border-border'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        {cliStatus?.loggedIn ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                        )}
                        <span className="text-slate-100">
                          {cliProvider === 'claude-code'
                            ? 'Claude Code 官方会员状态'
                            : 'OpenAI Codex 官方会员状态'}
                        </span>
                        {cliStatus?.version && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-surface text-slate-400 border border-border">
                            {cliStatus.version}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {cliAuthLoading === cliProvider
                          ? '正在检测本机官方 CLI 会员登录状态…'
                          : cliStatus?.summary ?? '点击右侧「刷新状态」检测本机登录状态'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void refreshCliAuth(cliProvider)}
                        disabled={cliAuthLoading === cliProvider || cliLoggingIn === cliProvider}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-45"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${cliAuthLoading === cliProvider ? 'animate-spin text-accent' : ''}`}
                        />
                        刷新状态
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCliLogin(cliProvider)}
                        disabled={cliLoggingIn === cliProvider || (cliStatus && !cliStatus.installed)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-45"
                      >
                        {cliLoggingIn === cliProvider ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <LogIn className="w-3.5 h-3.5" />
                        )}
                        {cliLoggingIn === cliProvider
                          ? '等待浏览器授权…'
                          : cliStatus?.loggedIn
                            ? '切换/重登会员'
                            : '一键浏览器登录会员'}
                      </button>

                      {cliStatus?.loggedIn && (
                        <button
                          type="button"
                          onClick={() => void handleCliLogout(cliProvider)}
                          disabled={cliAuthLoading === cliProvider}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-surface hover:bg-canvas text-slate-400 hover:text-rose-400 border border-border transition-colors"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          退出
                        </button>
                      )}
                    </div>
                  </div>
                </div>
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
                </div>

                {/* Temperature Slider (applicable to API providers) */}
                {!cliProvider && (
                  <div className="p-3.5 rounded-xl bg-panel/70 border border-border space-y-2">
                    <div className="flex items-center justify-between">
                      <label htmlFor="llm-temp" className="text-xs font-medium text-slate-300">
                        采样温度 (Temperature)
                      </label>
                      <span className="text-xs font-mono tabular-nums font-bold text-cyber">
                        {draft.llm.temperature.toFixed(2)}
                      </span>
                    </div>
                    <input
                      id="llm-temp"
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={draft.llm.temperature}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          llm: { ...prev.llm, temperature: Number(e.target.value) },
                        }))
                      }
                      className="w-full studio-slider studio-slider-cyber"
                    />
                    <p className="text-[11px] text-slate-400">
                      网文脑洞与玩梗建议 0.70–0.90；严谨拆书建议 0.30–0.50
                    </p>
                  </div>
                )}

                {/* Timeout */}
                <div
                  className={`p-3.5 rounded-xl bg-panel/70 border border-border space-y-2 ${
                    cliProvider ? 'md:col-span-2' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="llm-timeout" className="block text-xs font-medium text-slate-300">
                      单次请求超时 (ms)
                    </label>
                    <div className="flex flex-wrap items-center gap-1">
                      {[
                        { label: '60s', value: 60000 },
                        { label: '90s 推荐', value: 90000 },
                        { label: '180s 长文', value: 180000 },
                        { label: '300s 推理', value: 300000 },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              llm: { ...prev.llm, timeoutMs: opt.value },
                            }))
                          }
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium border transition-colors ${
                            draft.llm.timeoutMs === opt.value
                              ? 'bg-cyber/15 text-cyber border-cyber/45'
                              : 'bg-surface/80 text-slate-400 border-border hover:text-slate-200 hover:border-cyber/35'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    id="llm-timeout"
                    type="number"
                    min={3000}
                    max={300000}
                    step={1000}
                    value={draft.llm.timeoutMs}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        llm: { ...prev.llm, timeoutMs: Number(e.target.value) },
                      }))
                    }
                    className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-cyber/70"
                  />
                  <p className="text-[11px] text-slate-400">
                    融书蓝图、长章续写与深度去 AI 味自动保障至少 150–180 秒窗口，并自动继承系统代理；超时后优雅回退本地引擎
                  </p>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Test Connection + Save Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/70">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleTestConnection()}
              disabled={testing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
            >
              {testing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plug className="w-3.5 h-3.5" />
              )}
              {testing ? '正在测试连通性…' : '测试连接'}
            </button>

            <button
              type="button"
              onClick={() => void handleSaveSettings()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              保存配置
            </button>
          </div>

          <span className="text-[11px] text-slate-500">
            测试连接直接使用当前表单中的未保存参数，验证通过后再保存即可。
          </span>
        </div>

        {/* Test Result Card */}
        {testResult && (
          <div
            className={`p-4 rounded-xl border text-xs space-y-2 ${
              testResult.ok
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-100'
                : 'bg-rose-500/10 border-rose-500/35 text-rose-100'
            }`}
          >
            {testResult.ok ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" />
                    连通性验证通过
                  </span>
                  <div className="flex items-center gap-3 font-mono tabular-nums text-emerald-200">
                    <span>模型：{testResult.model}</span>
                    <span>延迟：{testResult.latencyMs} ms</span>
                  </div>
                </div>
                {testResult.preview && (
                  <p className="p-2.5 rounded-lg bg-canvas/70 border border-emerald-500/20 text-slate-200 leading-relaxed">
                    回复预览：{testResult.preview}
                  </p>
                )}
              </>
            ) : (
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-rose-300">模型连接测试未通过</p>
                  <p className="text-rose-200/90 mt-0.5">{testResult.errorMessage}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Section 2: Fanqie API Scraping Config */}
      <section className="bg-surface border border-border rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-border/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center shrink-0">
              <Radar className="w-4 h-4 text-accent" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">番茄小说 API 抓取配置</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                仅抓取公开榜单元数据，内置合规限频与离线快照降级机制。
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetFanqieDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            恢复默认模板
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label
              className="block text-xs font-medium text-slate-300 mb-1.5"
              htmlFor="fanqie-api-template"
            >
              热榜接口 URL 模板
            </label>
            <input
              id="fanqie-api-template"
              type="text"
              value={draft.fanqie.rankingApiTemplate}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  fanqie: { ...prev.fanqie, rankingApiTemplate: e.target.value },
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-xs font-mono text-slate-100 focus:outline-none focus:border-accent/70"
            />
            <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Info className="w-3 h-3 text-cyber" />
                支持占位符：
              </span>
              {URL_PLACEHOLDERS.map((item) => (
                <span
                  key={item.token}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-panel border border-border"
                >
                  <code className="font-mono text-cyber">{item.token}</code>
                  <span>{item.desc}</span>
                </span>
              ))}
            </div>
          </div>

          <div>
            <label
              className="block text-xs font-medium text-slate-300 mb-1.5"
              htmlFor="fanqie-category-template"
            >
              31 大分类子榜接口 URL 模板（支持 <code>{'{gender}'}</code> / <code>{'{categoryId}'}</code> / <code>{'{offset}'}</code> / <code>{'{limit}'}</code>）
            </label>
            <input
              id="fanqie-category-template"
              type="text"
              value={draft.fanqie.categoryApiTemplate ?? DEFAULT_FANQIE_CATEGORY_URL}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  fanqie: { ...prev.fanqie, categoryApiTemplate: e.target.value },
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-xs font-mono text-slate-100 focus:outline-none focus:border-accent/70"
            />
          </div>

          <div>
            <label
              className="block text-xs font-medium text-slate-300 mb-1.5"
              htmlFor="fanqie-search-template"
            >
              公开搜书接口 URL 模板（支持 <code>{'{query}'}</code> / <code>{'{offset}'}</code> / <code>{'{limit}'}</code>）
            </label>
            <input
              id="fanqie-search-template"
              type="text"
              value={draft.fanqie.searchApiTemplate ?? DEFAULT_FANQIE_SEARCH_URL}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  fanqie: { ...prev.fanqie, searchApiTemplate: e.target.value },
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-xs font-mono text-slate-100 focus:outline-none focus:border-accent/70"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-panel/70 border border-border space-y-1.5">
              <label htmlFor="fanqie-timeout" className="block text-xs font-medium text-slate-300">
                抓取超时时间 (ms)
              </label>
              <input
                id="fanqie-timeout"
                type="number"
                min={2000}
                max={60000}
                step={500}
                value={draft.fanqie.timeoutMs}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    fanqie: { ...prev.fanqie, timeoutMs: Number(e.target.value) },
                  }))
                }
                className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-accent/70"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-panel/70 border border-border space-y-1.5">
              <label htmlFor="fanqie-interval" className="block text-xs font-medium text-slate-300">
                最小请求间隔 (ms)
              </label>
              <input
                id="fanqie-interval"
                type="number"
                min={500}
                max={30000}
                step={100}
                value={draft.fanqie.minIntervalMs}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    fanqie: { ...prev.fanqie, minIntervalMs: Number(e.target.value) },
                  }))
                }
                className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-accent/70"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-panel/70 border border-border cursor-pointer select-none">
            <div>
              <span className="block text-xs font-semibold text-slate-200">
                启用离线热榜快照降级
              </span>
              <span className="block text-[11px] text-slate-400 mt-0.5">
                当远端榜单接口超时、限流或断网时，平滑切换至内置高热度参考榜单并标注来源。
              </span>
            </div>
            <input
              type="checkbox"
              checked={draft.fanqie.enableOfflineFallback}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  fanqie: { ...prev.fanqie, enableOfflineFallback: e.target.checked },
                }))
              }
              className="sr-only"
            />
            <span
              className={`w-10 h-5 rounded-full transition-colors flex items-center px-0.5 shrink-0 ${
                draft.fanqie.enableOfflineFallback ? 'bg-accent' : 'bg-slate-600'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-canvas transition-transform ${
                  draft.fanqie.enableOfflineFallback ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </label>
        </div>
      </section>

      {/* Section 3: Local Data Storage */}
      <section className="bg-surface border border-border rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-border/80">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Database className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-100">本地数据存储</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              项目设定、拆书资产库、融书蓝图历史与配置均采用原子写入落盘在本机目录。
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-panel border border-border">
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] text-slate-400 mb-1">工作区存储目录</span>
            <code className="block text-xs font-mono text-slate-200 break-all">{dataDir}</code>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyDataDir()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-surface hover:bg-canvas text-slate-300 border border-border transition-colors"
            >
              {copiedPath ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              复制路径
            </button>
            <button
              type="button"
              onClick={() => void handleOpenDataDir()}
              disabled={openingDir}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
            >
              {openingDir ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FolderOpen className="w-3.5 h-3.5" />
              )}
              在访达中打开数据目录
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
