import { Globe, LogOut, Maximize2, Minimize2, QrCode, RefreshCw } from 'lucide-react';
import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { PLATFORM_ORDER } from './constants';
import { CREATOR_PLATFORMS } from '@shared/constants';
import type { CreatorPlatformId, CreatorPortalAuthStatus } from '@shared/types';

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
  readonly wide: boolean;
  readonly onToggleWide: () => void;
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
  wide,
  onToggleWide,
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
              <button
                key={pid}
                type="button"
                onClick={() => setActivePlatform(pid)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                  active
                    ? 'bg-accent text-white border-accent shadow-sm'
                    : isLoggedIn
                      ? 'bg-emerald-500/10 text-emerald-200 border-emerald-500/35 hover:border-emerald-400'
                      : 'bg-panel text-slate-300 border-border hover:border-cyber/50'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isLoggedIn
                      ? active
                        ? 'bg-white'
                        : 'bg-emerald-400'
                      : active
                        ? 'bg-white/55'
                        : 'bg-slate-500'
                  }`}
                />
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="px-2 py-1 rounded-lg bg-panel border border-border text-[11px] font-mono text-slate-300">
            已登录 {loggedInPlatformCount}/{PLATFORM_ORDER.length} 平台
          </span>
          <button
            type="button"
            onClick={() => void refreshAllPortalAuth()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-panel hover:bg-canvas text-slate-200 border border-border text-[11px]"
          >
            <RefreshCw className="w-3 h-3 text-cyber" />
            刷新全平台状态
          </button>
        </div>
      </div>

      {/* Active Platform QR Methods & Direct Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-border/70 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
              portalAuth?.loggedIn
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-amber-500/10 text-amber-200 border-amber-500/35'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                portalAuth?.loggedIn ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
              }`}
            />
            {portalAuth?.loggedIn
              ? `${CREATOR_PLATFORMS[activePlatform].shortLabel} 已持久登录`
              : '等待手机扫码 / 账号登录（自动检测）'}
          </span>

          <div className="flex flex-wrap items-center gap-1">
            {CREATOR_PLATFORMS[activePlatform].qrMethods.map((method) => (
              <span
                key={method}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyber/10 text-cyber border border-cyber/25 text-[10px] font-medium"
              >
                <QrCode className="w-2.5 h-2.5" />
                {method}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleWide}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 text-[11px] font-semibold"
          >
            {wide ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            {wide ? '显示复制栏' : '放大后台'}
          </button>
          <button
            type="button"
            onClick={() =>
              void openOrSyncPortalView(
                activePlatform,
                CREATOR_PLATFORMS[activePlatform].loginUrl,
              )
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-accent/15 hover:bg-accent/25 text-accent border border-accent/40 text-[11px] font-semibold"
          >
            <QrCode className="w-3 h-3" />
            打开扫码登录页
          </button>
          <button
            type="button"
            onClick={() =>
              void openOrSyncPortalView(
                activePlatform,
                CREATOR_PLATFORMS[activePlatform].url,
              )
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-panel hover:bg-canvas text-slate-200 border border-border text-[11px]"
          >
            <Globe className="w-3 h-3 text-cyber" />
            作家工作台
          </button>
          <button
            type="button"
            onClick={() => void reloadCreatorPortal()}
            className="px-2.5 py-1 rounded-lg bg-panel hover:bg-canvas text-slate-200 border border-border text-[11px]"
          >
            刷新页面
          </button>
          <button
            type="button"
            onClick={() => void handleLogoutPortal()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[11px]"
          >
            <LogOut className="w-3 h-3" />
            退出该平台
          </button>
        </div>
      </div>
    </div>
  );
}
