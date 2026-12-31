import type { ReactElement } from 'react';
import { AlertCircle, CheckCircle2, LogIn, LogOut, RefreshCw } from 'lucide-react';
import type { CliAuthProvider, CliProviderAuthStatus } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { cn } from '../ui/cn';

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
      className={cn(
        'p-4 rounded-xl border space-y-3',
        cliStatus?.loggedIn ? 'bg-success/10 border-success/35' : 'bg-panel/80 border-border',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs font-semibold">
            {cliStatus?.loggedIn ? (
              <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-warning shrink-0" />
            )}
            <span className="text-slate-100">
              {cliProvider === 'claude-code'
                ? 'Claude Code 官方会员状态'
                : cliProvider === 'gemini-oauth'
                  ? 'Google / Antigravity 官方会员状态'
                  : 'OpenAI Codex 官方会员状态'}
            </span>
            {cliStatus?.version && <Badge className="font-mono text-slate-400">{cliStatus.version}</Badge>}
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {cliAuthLoading === cliProvider
              ? '正在检测本机官方 CLI 会员登录状态…'
              : cliStatus?.summary ?? '点击右侧「刷新状态」检测本机登录状态'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            onClick={() => void refreshCliAuth(cliProvider)}
            disabled={cliAuthLoading === cliProvider || cliLoggingIn === cliProvider}
            className="gap-1 bg-surface"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', cliAuthLoading === cliProvider && 'animate-spin text-accent-ink')} />
            刷新状态
          </Button>

          <Button
            variant="primary"
            onClick={() => void handleCliLogin(cliProvider)}
            disabled={cliLoggingIn === cliProvider || (cliStatus && !cliStatus.installed)}
            className="px-3.5"
          >
            {cliLoggingIn === cliProvider ? <Spinner /> : <LogIn className="w-3.5 h-3.5" />}
            {cliLoggingIn === cliProvider
              ? '等待浏览器授权…'
              : cliStatus?.loggedIn
                ? '切换/重登会员'
                : '一键浏览器登录会员'}
          </Button>

          {cliStatus?.loggedIn && (
            <Button
              onClick={() => void handleCliLogout(cliProvider)}
              disabled={cliAuthLoading === cliProvider}
              className="gap-1 px-2.5 bg-surface text-slate-400 hover:text-danger"
            >
              <LogOut className="w-3.5 h-3.5" />
              退出
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
