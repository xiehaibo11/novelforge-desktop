import { useCallback, useState } from 'react';
import type { RefObject } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { FanqieAuthSessionStatus } from '@shared/types';

export interface FanqieAuthOptions {
  api: DesktopApi;
  isMountedRef: RefObject<boolean>;
  onNotify: (
    message: string,
    level?: 'success' | 'info' | 'error',
    action?: { label: string; onClick: () => void },
  ) => void;
  loadDirectory: (forceRefresh: boolean) => Promise<void>;
}

export interface FanqieAuthState {
  authStatus: FanqieAuthSessionStatus | null;
  loggingOut: boolean;
  refreshAuthStatus: () => Promise<FanqieAuthSessionStatus | null>;
  handleLogoutFanqie: () => Promise<void>;
}

export function useFanqieAuth({
  api,
  isMountedRef,
  onNotify,
  loadDirectory,
}: FanqieAuthOptions): FanqieAuthState {
  const [authStatus, setAuthStatus] = useState<FanqieAuthSessionStatus | null>(null);
  const [loggingOut, setLoggingOut] = useState<boolean>(false);

  const refreshAuthStatus = useCallback(async (): Promise<FanqieAuthSessionStatus | null> => {
    try {
      const res = await api.getFanqieAuthStatus();
      if (isMountedRef.current && res.ok) {
        setAuthStatus(res.data);
        return res.data;
      }
    } catch {
      // Ignore probe error
    }
    return null;
  }, [api]);

  async function handleLogoutFanqie(): Promise<void> {
    setLoggingOut(true);
    try {
      const res = await api.logoutFanqieAuth();
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        setAuthStatus(res.data);
        onNotify('已退出番茄官方账号并清除本地持久化登录态', 'info');
        void loadDirectory(true);
      } else {
        onNotify(`退出失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setLoggingOut(false);
      }
    }
  }

  return { authStatus, loggingOut, refreshAuthStatus, handleLogoutFanqie };
}
