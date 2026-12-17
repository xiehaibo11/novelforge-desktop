import { useEffect } from 'react';
import { measureSlotBounds } from './drawerHelpers';
import type { Dispatch, SetStateAction, RefObject } from 'react';
import type { DesktopApi } from '@shared/ipc';

export interface FanqieReaderSyncOptions {
  api: DesktopApi;
  isMountedRef: RefObject<boolean>;
  activeLiveUrl: string | null;
  readerSlotRef: RefObject<HTMLDivElement | null>;
  readerLoadSeqRef: RefObject<number>;
  readerRetryTick: number;
  showReaderSidebar: boolean;
  setReaderLoading: Dispatch<SetStateAction<boolean>>;
  setReaderError: Dispatch<SetStateAction<string | null>>;
}

/** 同步 Electron 原生 WebContentsView 的位置与尺寸到阅读槽位 */
export function useFanqieReaderSync({
  api,
  isMountedRef,
  activeLiveUrl,
  readerSlotRef,
  readerLoadSeqRef,
  readerRetryTick,
  showReaderSidebar,
  setReaderLoading,
  setReaderError,
}: FanqieReaderSyncOptions): void {
  // Mount & sync Electron native WebContentsView directly onto readerSlotRef
  useEffect(() => {
    if (!activeLiveUrl) {
      void api.closeInAppReader();
      return;
    }

    let cancelled = false;
    const seq = readerLoadSeqRef.current + 1;
    readerLoadSeqRef.current = seq;
    setReaderLoading(true);
    setReaderError(null);

    const openNow = async (): Promise<void> => {
      const bounds = measureSlotBounds(readerSlotRef.current);
      if (!bounds || cancelled) {
        return;
      }
      try {
        const res = await api.openInAppReader({ url: activeLiveUrl, bounds });
        if (cancelled || !isMountedRef.current || readerLoadSeqRef.current !== seq) {
          return;
        }
        if (!res.ok) {
          setReaderError(res.error.message);
        }
      } catch (err: unknown) {
        if (cancelled || !isMountedRef.current || readerLoadSeqRef.current !== seq) {
          return;
        }
        setReaderError(err instanceof Error ? err.message : '内嵌阅读器加载异常');
      } finally {
        if (!cancelled && isMountedRef.current && readerLoadSeqRef.current === seq) {
          setReaderLoading(false);
        }
      }
    };

    const rafId = window.requestAnimationFrame(() => {
      void openNow();
    });

    const syncBounds = (): void => {
      if (cancelled) {
        return;
      }
      const bounds = measureSlotBounds(readerSlotRef.current);
      if (bounds) {
        void api.resizeInAppReader(bounds);
      }
    };

    const observer = new ResizeObserver(syncBounds);
    if (readerSlotRef.current) {
      observer.observe(readerSlotRef.current);
    }
    window.addEventListener('resize', syncBounds);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', syncBounds);
    };
  }, [activeLiveUrl, api, readerRetryTick]);

  // Re-sync native WebContentsView bounds immediately when collapsing/expanding the left chapter rail
  useEffect(() => {
    if (!activeLiveUrl) {
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      const bounds = measureSlotBounds(readerSlotRef.current);
      if (bounds) {
        void api.resizeInAppReader(bounds);
      }
    });
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [activeLiveUrl, api, showReaderSidebar]);
}
