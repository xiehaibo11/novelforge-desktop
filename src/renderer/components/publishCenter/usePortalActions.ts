import { useRef } from 'react';
import { CREATOR_PLATFORMS } from '@shared/constants';
import type { PublishCenterViewProps, PublishFormState, PortalSync } from './types';

export interface PortalActions {
  readonly handleLogoutPortal: () => Promise<void>;
  readonly handleCopyText: (key: string, text: string, label: string) => Promise<void>;
}

/** 退出官方后台登录与复制发布文本。 */
export function usePortalActions(
  options: PublishCenterViewProps,
  form: PublishFormState,
  portal: PortalSync,
): PortalActions {
  const { api, onNotify } = options;
  const { isMountedRef, activePlatform, portalOpenRef, setCopiedKey, setPortalAuthMap } = form;
  const { openOrSyncPortalView } = portal;
  const activePlatformRef = useRef(activePlatform);
  activePlatformRef.current = activePlatform;

  async function handleLogoutPortal(): Promise<void> {
    const targetPlatform = activePlatform;
    const res = await api.logoutCreatorPortal(targetPlatform);
    if (!isMountedRef.current) return;
    if (res.ok) {
      portalOpenRef.current = false;
      setPortalAuthMap((prev) => ({ ...prev, [targetPlatform]: res.data }));
      onNotify(res.data.summary, 'info');
      window.setTimeout(() => {
        if (!isMountedRef.current || activePlatformRef.current !== targetPlatform) return;
        void openOrSyncPortalView(targetPlatform, CREATOR_PLATFORMS[targetPlatform].loginUrl);
      }, 150);
    } else {
      onNotify(`退出失败：${res.error.message}`, 'error');
    }
  }

  async function handleCopyText(key: string, text: string, label: string): Promise<void> {
    if (!text.trim()) {
      onNotify(`${label}为空，暂无可复制内容`, 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      if (!isMountedRef.current) return;
      setCopiedKey(key);
      onNotify(`已复制${label}，在弹出的官方后台窗口按 Cmd+V 即可直接粘贴`, 'success');
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedKey((cur) => (cur === key ? null : cur));
        }
      }, 1500);
    } catch {
      onNotify('写入剪贴板失败', 'error');
    }
  }

  return { handleLogoutPortal, handleCopyText };
}
