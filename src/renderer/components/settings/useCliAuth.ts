import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { CliAuthProvider, CliProviderAuthStatus } from '@shared/types';
import type { SettingsNotify } from './settingsTypes';

export interface CliAuthController {
  readonly cliAuthMap: Partial<Record<CliAuthProvider, CliProviderAuthStatus>>;
  readonly cliAuthLoading: CliAuthProvider | null;
  readonly cliLoggingIn: CliAuthProvider | null;
  readonly refreshCliAuth: (provider: CliAuthProvider) => Promise<void>;
  readonly handleCliLogin: (provider: CliAuthProvider) => Promise<void>;
  readonly handleCliLogout: (provider: CliAuthProvider) => Promise<void>;
}

export function useCliAuth(
  api: DesktopApi,
  isMountedRef: RefObject<boolean>,
  onNotify: SettingsNotify,
): CliAuthController {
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
        : provider === 'gemini-oauth'
          ? '正在唤起 Google Antigravity 官方浏览器账号授权（请在弹出的浏览器中登录谷歌账号）…'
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
    // 打开设置页即探测本机 OpenAI Codex、Claude Code 与 Google Gemini 会员登录状态
    void refreshCliAuth('openai-oauth');
    void refreshCliAuth('claude-code');
    void refreshCliAuth('gemini-oauth');
    return () => {
      isMountedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { cliAuthMap, cliAuthLoading, cliLoggingIn, refreshCliAuth, handleCliLogin, handleCliLogout };
}
