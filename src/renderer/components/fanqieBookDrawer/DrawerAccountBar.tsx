import { ShieldCheck, LogIn, LogOut } from 'lucide-react';
import type { ReactElement } from 'react';
import type { FanqieAuthSessionStatus } from '@shared/types';
import { Button } from '../ui/Button';

export interface DrawerAccountBarProps {
  isOfflineBook: boolean;
  authStatus: FanqieAuthSessionStatus | null;
  loading: boolean;
  loggingOut: boolean;
  loadDirectory: (forceRefresh: boolean) => Promise<void>;
  handleLogoutFanqie: () => Promise<void>;
  handleOpenOfficialLoginInApp: () => void;
}

/** 番茄官方账号登录态条（登录、同步权益、退出） */
export function DrawerAccountBar({
  isOfflineBook,
  authStatus,
  loading,
  loggingOut,
  loadDirectory,
  handleLogoutFanqie,
  handleOpenOfficialLoginInApp,
}: DrawerAccountBarProps): ReactElement | null {
  if (isOfflineBook) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-panel/80 border border-border text-[11px]">
      <div className="flex items-center gap-1.5 min-w-0">
        {authStatus?.loggedIn ? (
          <>
            <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0" />
            <span className="font-medium text-success truncate">
              番茄官方登录态已本地保存（重启免重登 · 按官方账号 SVIP 权益同步解锁）
            </span>
          </>
        ) : (
          <>
            <LogIn className="w-3.5 h-3.5 text-cyber shrink-0" />
            <span className="text-slate-400 truncate">未保存官方登录态 · 登录后可持久保存扫码/手机号会话并同步 SVIP 网页畅读</span>
          </>
        )}
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {authStatus?.loggedIn ? (
          <>
            <Button variant="secondary" size="xs" onClick={() => void loadDirectory(true)} disabled={loading} className="px-2 py-0.5 rounded-md text-cyber border-cyber/35">
              同步账号权益
            </Button>
            <Button variant="secondary" size="xs" onClick={() => void handleLogoutFanqie()} disabled={loggingOut} className="px-2 py-0.5 rounded-md text-slate-400 hover:text-danger">
              <LogOut className="w-3 h-3" />
              退出登录
            </Button>
          </>
        ) : (
          <Button variant="tinted" tone="cyber" size="xs" onClick={handleOpenOfficialLoginInApp} className="px-2.5 py-0.5 rounded-md">
            <LogIn className="w-3 h-3" />
            扫码/手机号登录
          </Button>
        )}
      </div>
    </div>
  );
}
