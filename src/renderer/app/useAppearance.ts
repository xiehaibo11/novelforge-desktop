import { useCallback, useEffect, useRef } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { AccentColorId, AppThemeId, AppearanceConfig, AppSettings } from '@shared/types';
import { applyDocumentTheme } from './appHelpers';
import type { AppNotify } from './appTypes';
import type { AppSession } from './useAppSession';

export interface AppearanceController {
  readonly currentThemeId: AppThemeId;
  readonly currentAccentId: AccentColorId;
  readonly handleQuickAppearanceChange: (patch: Partial<AppearanceConfig>) => Promise<void>;
}

export function useAppearance(api: DesktopApi, session: AppSession, notify: AppNotify): AppearanceController {
  const appearanceSeqRef = useRef<number>(0);
  const { isMountedRef, workspace, setWorkspace } = session;
  const currentThemeId: AppThemeId = workspace?.settings.appearance?.theme ?? 'daylight';
  const currentAccentId: AccentColorId = workspace?.settings.appearance?.accent ?? 'theme-default';
  useEffect(() => {
    applyDocumentTheme(currentThemeId, currentAccentId);
  }, [currentThemeId, currentAccentId]);
  const handleQuickAppearanceChange = useCallback(
    async (patch: Partial<AppearanceConfig>): Promise<void> => {
      if (!workspace) {
        return;
      }
      const nextAppearance: AppearanceConfig = {
        theme: patch.theme ?? workspace.settings.appearance?.theme ?? 'daylight',
        accent: patch.accent ?? workspace.settings.appearance?.accent ?? 'theme-default',
      };
      const nextSettings: AppSettings = {
        ...workspace.settings,
        appearance: nextAppearance,
      };
      const seq = appearanceSeqRef.current + 1;
      appearanceSeqRef.current = seq;

      // 立即乐观生效，保证零延迟视觉反馈
      applyDocumentTheme(nextAppearance.theme, nextAppearance.accent);
      setWorkspace((prev) => (prev ? { ...prev, settings: nextSettings } : prev));

      try {
        const res = await api.saveSettings(nextSettings);
        if (!isMountedRef.current || appearanceSeqRef.current !== seq) {
          return;
        }
        if (res.ok) {
          setWorkspace((prev) => (prev ? { ...prev, settings: res.data } : prev));
        } else {
          notify(`保存主题设置失败：${res.error.message}`, 'error');
        }
      } catch (err: unknown) {
        if (!isMountedRef.current || appearanceSeqRef.current !== seq) {
          return;
        }
        notify(err instanceof Error ? err.message : '保存主题设置异常', 'error');
      }
    },
    [api, notify, workspace]
  );
  return { currentThemeId, currentAccentId, handleQuickAppearanceChange };
}
