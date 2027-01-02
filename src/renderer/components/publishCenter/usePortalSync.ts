import { useCallback, useEffect, useRef } from 'react';
import { CREATOR_PLATFORMS } from '@shared/constants';
import type { CreatorPlatformId, CreatorPortalAuthStatus, ReaderBounds } from '@shared/types';
import type { PublishCenterViewProps, PublishFormState, PortalSync } from './types';

/** 官方后台开成独立窗口，位置和大小由窗口自己定；共享协议要求宽高至少为 1，主机忽略它 */
export const NO_BOUNDS: ReaderBounds = { x: 0, y: 0, width: 1, height: 1 };

/** 官方创作者后台的登录态轮询，以及每个平台只自动打开一次独立窗口。 */
export function usePortalSync(options: PublishCenterViewProps, form: PublishFormState): PortalSync {
  const { api, isActive = true, onNotify } = options;
  const isActiveRef = useRef<boolean>(isActive);
  isActiveRef.current = isActive;
  const {
    isMountedRef,
    portalOpenRef,
    portalReqSeqRef,
    subTab,
    subTabRef,
    activePlatform,
    portalAuth,
    setPortalAuthMap,
    setPortalLoading,
    setPortalError,
  } = form;
  /** 窗口已为哪个平台打开过：切换标签页回来不重开，切换平台才重开 */
  const openedPlatformRef = useRef<CreatorPlatformId | null>(null);

  const refreshAllPortalAuth = useCallback(async (): Promise<void> => {
    const res = await api.getAllCreatorPortalAuthStatuses();
    if (isMountedRef.current && res.ok) {
      const next: Partial<Record<CreatorPlatformId, CreatorPortalAuthStatus>> = {};
      for (const item of res.data) {
        next[item.platform] = item;
      }
      setPortalAuthMap(next);
    }
  }, [api]);

  useEffect(() => {
    void refreshAllPortalAuth();
  }, [refreshAllPortalAuth]);

  const refreshPortalAuth = useCallback(
    async (platform: CreatorPlatformId, notifyOnLogin = false): Promise<void> => {
      const res = await api.getCreatorPortalAuthStatus(platform);
      if (isMountedRef.current && res.ok) {
        setPortalAuthMap((prev) => {
          const wasLoggedIn = Boolean(prev[platform]?.loggedIn);
          if (notifyOnLogin && !wasLoggedIn && res.data.loggedIn) {
            onNotify(
              `✓ ${CREATOR_PLATFORMS[platform].label} 扫码登录成功，登录态已本地持久化保存！`,
              'success',
            );
          }
          return { ...prev, [platform]: res.data };
        });
      }
    },
    [api, onNotify],
  );

  const openOrSyncPortalView = useCallback(
    async (platform: CreatorPlatformId, customUrl?: string): Promise<void> => {
      const reqSeq = portalReqSeqRef.current + 1;
      portalReqSeqRef.current = reqSeq;
      setPortalLoading(true);
      setPortalError(null);
      portalOpenRef.current = true;
      try {
        const res = await api.openCreatorPortal({
          platform,
          bounds: NO_BOUNDS,
          ...(customUrl ? { url: customUrl } : {}),
        });
        // 已被后一次打开取代：以后一次为准
        if (!isMountedRef.current || portalReqSeqRef.current !== reqSeq) return;
        if (res.ok) {
          openedPlatformRef.current = platform;
          void refreshPortalAuth(platform);
        } else {
          portalOpenRef.current = false;
          if (openedPlatformRef.current === platform) openedPlatformRef.current = null;
          setPortalError(res.error.message);
        }
      } catch (err: unknown) {
        if (isMountedRef.current && portalReqSeqRef.current === reqSeq) {
          portalOpenRef.current = false;
          if (openedPlatformRef.current === platform) openedPlatformRef.current = null;
          setPortalError(err instanceof Error ? err.message : '打开创作者后台失败');
        }
      } finally {
        if (isMountedRef.current && portalReqSeqRef.current === reqSeq) {
          setPortalLoading(false);
        }
      }
    },
    [api, refreshPortalAuth],
  );

  // 扫码登录期间自动轮询检测（仅在发布中心激活且处于门户页时每 3.5 秒检查一次）
  useEffect(() => {
    if (!isActive || subTab !== 'portal' || portalAuth?.loggedIn) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      if (isActiveRef.current && portalOpenRef.current && subTabRef.current === 'portal') {
        void refreshPortalAuth(activePlatform, true);
      }
    }, 3500);
    return () => {
      window.clearInterval(timer);
    };
  }, [activePlatform, isActive, portalAuth?.loggedIn, refreshPortalAuth, subTab]);

  // 进入标签页或切换平台时打开一次；打开成功才记入已打开，失败则下次切回可自动重试
  useEffect(() => {
    if (!isActive || subTab !== 'portal' || openedPlatformRef.current === activePlatform) {
      return;
    }
    void openOrSyncPortalView(activePlatform);
  }, [activePlatform, isActive, openOrSyncPortalView, subTab]);

  return {
    refreshAllPortalAuth,
    refreshPortalAuth,
    openOrSyncPortalView,
  };
}
