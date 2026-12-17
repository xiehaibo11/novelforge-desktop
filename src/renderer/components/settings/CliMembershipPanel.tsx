import type { ReactElement } from 'react';
import { AlertCircle, CheckCircle2, LogIn, LogOut, Loader2, RefreshCw } from 'lucide-react';
import type { CliAuthProvider, CliProviderAuthStatus } from '@shared/types';

export interface CliMembershipPanelProps {
  readonly cliProvider: CliAuthProvider;
  readonly cliStatus: CliProviderAuthStatus | undefined;
  readonly cliAuthLoading: CliAuthProvider | null;
  readonly cliLoggingIn: CliAuthProvider | null;
  readonly refreshCliAuth: (provider: CliAuthProvider) => Promise<void>;
  readonly handleCliLogin: (provider: CliAuthProvider) => Promise<void>;
  readonly handleCliLogout: (provider: CliAuthProvider) => Promise<void>;
}

export function CliMembershipPanel({
  cliProvider,
  cliStatus,
  cliAuthLoading,
  cliLoggingIn,
  refreshCliAuth,
  handleCliLogin,
  handleCliLogout,
}: CliMembershipPanelProps): ReactElement {
  return (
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
                            : cliProvider === 'gemini-oauth'
                              ? 'Google / Antigravity 官方会员状态'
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
  );
}
