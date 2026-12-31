import { Globe, LogOut, QrCode, RefreshCw } from 'lucide-react';
import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { PLATFORM_ORDER } from './constants';
import { CREATOR_PLATFORMS } from '@shared/constants';
import type { CreatorPlatformId, CreatorPortalAuthStatus } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ToggleChip } from '../ui/ToggleChip';

export interface PortalPlatformPanelProps {
  readonly activePlatform: CreatorPlatformId;
  readonly setActivePlatform: Dispatch<SetStateAction<CreatorPlatformId>>;
  readonly portalAuthMap: Partial<Record<CreatorPlatformId, CreatorPortalAuthStatus>>;
  readonly portalAuth: CreatorPortalAuthStatus | null;
  readonly loggedInPlatformCount: number;
  readonly handleLogoutPortal: () => Promise<void>;
  readonly openOrSyncPortalView: (platform: CreatorPlatformId, customUrl?: string) => Promise<void>;
  readonly refreshAllPortalAuth: () => Promise<void>;
  readonly reloadCreatorPortal: () => Promise<unknown>;
}

export function PortalPlatformPanel({
  activePlatform,
  setActivePlatform,
  portalAuthMap,
  portalAuth,
  loggedInPlatformCount,
  handleLogoutPortal,
  openOrSyncPortalView,
  refreshAllPortalAuth,
  reloadCreatorPortal,
}: PortalPlatformPanelProps): ReactElement {
  return (
    <div className="p-3.5 rounded-2xl bg-surface border border-border space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {PLATFORM_ORDER.map((pid) => {
            const meta = CREATOR_PLATFORMS[pid];
            const active = activePlatform === pid;
            const isLoggedIn = Boolean(portalAuthMap[pid]?.loggedIn);
            return (
              <ToggleChip
                key={pid}
                size="lg"
                tone="accent"
                selected={active}
                onClick={() => setActivePlatform(pid)}
                className={
                  active
                    ? 'bg-accent text-white border-accent font-semibold shadow-sm'
                    : isLoggedIn
                      ? 'bg-success/10 text-success border-success/35 hover:border-success'
                      : 'bg-panel text-slate-300 border-border hover:border-cyber/50'
                }
              >
                <span
                  aria-hidden
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isLoggedIn ? (active ? 'bg-white' : 'bg-success') : active ? 'bg-white/55' : 'bg-slate-500'
                  }`}
                />
                <span>{meta.shortLabel}</span>
              </ToggleChip>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Badge tone="neutral" size="md" className="font-mono font-normal text-slate-300">
            已登录 {loggedInPlatformCount}/{PLATFORM_ORDER.length} 平台
          </Badge>
          <Button variant="secondary" size="xs" onClick={() => void refreshAllPortalAuth()} className="font-normal text-slate-200">
            <RefreshCw className="w-3 h-3 text-cyber" />
            刷新全平台状态
          </Button>
        </div>
      </div>

      {/* Active Platform QR Methods & Direct Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-border/70 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={portalAuth?.loggedIn ? 'success' : 'warning'} size="md" className="font-medium">
            <span
              aria-hidden
              className={`w-2 h-2 rounded-full ${portalAuth?.loggedIn ? 'bg-success' : 'bg-warning animate-pulse'}`}
            />
            {portalAuth?.loggedIn
              ? `${CREATOR_PLATFORMS[activePlatform].shortLabel} 已持久登录`
              : '等待手机扫码 / 账号登录（自动检测）'}
          </Badge>

          <div className="flex flex-wrap items-center gap-1">
            {CREATOR_PLATFORMS[activePlatform].qrMethods.map((method) => (
              <Badge key={method} tone="cyber" size="xs" className="gap-1 font-medium">
                <QrCode className="w-2.5 h-2.5" />
                {method}
              </Badge>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="tinted"
            tone="accent"
            size="xs"
            className="font-semibold"
            onClick={() => void openOrSyncPortalView(activePlatform, CREATOR_PLATFORMS[activePlatform].loginUrl)}
          >
            <QrCode className="w-3 h-3" />
            打开扫码登录页
          </Button>
          <Button
            variant="secondary"
            size="xs"
            className="font-normal text-slate-200"
            onClick={() => void openOrSyncPortalView(activePlatform, CREATOR_PLATFORMS[activePlatform].url)}
          >
            <Globe className="w-3 h-3 text-cyber" />
            作家工作台
          </Button>
          <Button variant="secondary" size="xs" className="font-normal text-slate-200" onClick={() => void reloadCreatorPortal()}>
            刷新页面
          </Button>
          <Button variant="danger" size="xs" className="font-normal" onClick={() => void handleLogoutPortal()}>
            <LogOut className="w-3 h-3" />
            退出该平台
          </Button>
        </div>
      </div>
    </div>
  );
}
