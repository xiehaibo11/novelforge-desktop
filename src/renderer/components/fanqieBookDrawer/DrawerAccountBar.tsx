import { ShieldCheck, LogIn, LogOut } from 'lucide-react';
import type { ReactElement } from 'react';
import type { FanqieAuthSessionStatus } from '@shared/types';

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
}: DrawerAccountBarProps): ReactElement {
  return (
    <>
            {!isOfflineBook && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-panel/80 border border-border text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  {authStatus?.loggedIn ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="font-medium text-emerald-300 truncate">
                        番茄官方登录态已本地保存（重启免重登 · 按官方账号 SVIP 权益同步解锁）
                      </span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-3.5 h-3.5 text-cyber shrink-0" />
                      <span className="text-slate-400 truncate">
                        未保存官方登录态 · 登录后可持久保存扫码/手机号会话并同步 SVIP 网页畅读
                      </span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {authStatus?.loggedIn ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void loadDirectory(true)}
                        disabled={loading}
                        className="px-2 py-0.5 rounded-md bg-surface hover:bg-canvas text-cyber border border-cyber/35 transition-colors disabled:opacity-45"
                      >
                        同步账号权益
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleLogoutFanqie()}
                        disabled={loggingOut}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface hover:bg-canvas text-slate-400 hover:text-rose-400 border border-border transition-colors disabled:opacity-45"
                      >
                        <LogOut className="w-3 h-3" />
                        退出登录
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenOfficialLoginInApp}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors"
                    >
                      <LogIn className="w-3 h-3" />
                      扫码/手机号登录
                    </button>
                  )}
                </div>
              </div>
            )}
    </>
  );
}
