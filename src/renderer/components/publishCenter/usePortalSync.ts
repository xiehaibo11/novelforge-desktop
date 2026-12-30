import { useCallback, useEffect } from 'react';
import { CREATOR_PLATFORMS } from '@shared/constants';
import type { CreatorPlatformId, CreatorPortalAuthStatus } from '@shared/types';
import type { PublishCenterViewProps, PublishFormState, PortalSync } from './types';

/** 官方创作者后台的登录态轮询与 WebContentsView 分屏同步；effect 顺序与原视图一致。 */
export function usePortalSync(options: PublishCenterViewProps, form: PublishFormState): PortalSync {
  const { api, suppressNativeView = false, onNotify } = options;
  const {
    isMountedRef,
    portalHostRef,
    portalOpenRef,
    portalReqSeqRef,
    subTab,
    subTabRef,
    suppressNativeViewRef,
    activePlatform,
    portalAuth,
    setPortalAuthMap,
    setPortalLoading,
    setPortalError,
  } = form;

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

  const computeVisiblePortalBounds = useCallback((): {
    x: number;
    y: number;
    width: number;
    height: number;
  } | null => {
    const host = portalHostRef.current;
    if (!host) return null;
    const rect = host.getBoundingClientRect();
    const scrollContainer = host.closest('main');
    const containerRect = scrollContainer ? scrollContainer.getBoundingClientRect() : null;
    const topClip = containerRect ? Math.max(rect.top, containerRect.top) : Math.max(rect.top, 56);
    const bottomClip = containerRect
      ? Math.min(rect.bottom, containerRect.bottom)
      : Math.min(rect.bottom, window.innerHeight);
    const leftClip = containerRect ? Math.max(rect.left, containerRect.left) : Math.max(rect.left, 0);
    const rightClip = containerRect
      ? Math.min(rect.right, containerRect.right)
      : Math.min(rect.right, window.innerWidth);
    const width = rightClip - leftClip;
    const height = bottomClip - topClip;
    if (width < 160 || height < 160) {
      return null;
    }
    return { x: leftClip, y: topClip, width, height };
  }, []);

  const openOrSyncPortalView = useCallback(
    async (platform: CreatorPlatformId, customUrl?: string): Promise<void> => {
      const bounds = computeVisiblePortalBounds();
      if (!bounds) return;

      const reqSeq = portalReqSeqRef.current + 1;
      portalReqSeqRef.current = reqSeq;
      setPortalLoading(true);
      setPortalError(null);
      // 主进程一收到请求就贴出页面，加载完才返回；加载途中也要能跟着缩放、滚动和关闭
      portalOpenRef.current = true;
      try {
        const res = await api.openCreatorPortal({
          platform,
          bounds,
          ...(customUrl ? { url: customUrl } : {}),
        });
        const visible =
          isMountedRef.current && subTabRef.current === 'portal' && !suppressNativeViewRef.current;
        // 已被后一次打开取代：页面归后一次管，这里再关就会关掉新页面
        if (visible && portalReqSeqRef.current !== reqSeq) return;
        if (!visible) {
          portalOpenRef.current = false;
          void api.closeCreatorPortal();
          return;
        }
        if (res.ok) {
          void refreshPortalAuth(platform);
        } else {
          portalOpenRef.current = false;
          setPortalError(res.error.message);
        }
      } catch (err: unknown) {
        if (isMountedRef.current && portalReqSeqRef.current === reqSeq) {
          portalOpenRef.current = false;
          setPortalError(err instanceof Error ? err.message : '打开创作者后台失败');
        }
      } finally {
        if (isMountedRef.current && portalReqSeqRef.current === reqSeq) {
          setPortalLoading(false);
        }
      }
    },
    [api, computeVisiblePortalBounds, refreshPortalAuth],
  );

  // 扫码登录期间自动轮询检测（每 3.5 秒检查一次，手机确认扫码后立即变绿并弹出成功提示）
  useEffect(() => {
    if (subTab !== 'portal' || suppressNativeView || portalAuth?.loggedIn) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      if (portalOpenRef.current && subTabRef.current === 'portal' && !suppressNativeViewRef.current) {
        void refreshPortalAuth(activePlatform, true);
      }
    }, 3500);
    return () => {
      window.clearInterval(timer);
    };
  }, [activePlatform, portalAuth?.loggedIn, refreshPortalAuth, subTab, suppressNativeView]);

  // Sync WebContentsView visibility with tab, overlay & scroll container state
  useEffect(() => {
    if (subTab !== 'portal' || suppressNativeView) {
      portalReqSeqRef.current += 1;
      if (portalOpenRef.current) {
        portalOpenRef.current = false;
        void api.closeCreatorPortal();
      }
      return undefined;
    }

    const timer = window.setTimeout(() => {
      void openOrSyncPortalView(activePlatform);
    }, 60);

    const syncBounds = (): void => {
      if (!portalOpenRef.current || subTabRef.current !== 'portal' || suppressNativeViewRef.current) {
        return;
      }
      const bounds = computeVisiblePortalBounds();
      if (bounds) {
        void api.resizeCreatorPortal(bounds);
      }
    };

    const hostEl = portalHostRef.current;
    const scrollParent = hostEl?.closest('main') ?? null;
    const observer = new ResizeObserver(syncBounds);
    if (hostEl) {
      observer.observe(hostEl);
    }
    window.addEventListener('resize', syncBounds);
    scrollParent?.addEventListener('scroll', syncBounds, { passive: true });

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('resize', syncBounds);
      scrollParent?.removeEventListener('scroll', syncBounds);
    };
  }, [activePlatform, api, computeVisiblePortalBounds, openOrSyncPortalView, subTab, suppressNativeView]);

  return {
    refreshAllPortalAuth,
    refreshPortalAuth,
    computeVisiblePortalBounds,
    openOrSyncPortalView,
  };
}
