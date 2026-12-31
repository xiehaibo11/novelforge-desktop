import { useEffect } from 'react';
import type { Dispatch, SetStateAction, RefObject } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { ReaderBounds } from '@shared/types';
import type { ReaderTarget } from './drawerHelpers';

// 阅读器是独立窗口，位置和尺寸由窗口系统决定。共享协议要求宽高至少为 1，宿主忽略这组值。
const UNUSED_READER_BOUNDS: ReaderBounds = { x: 0, y: 0, width: 1, height: 1 };

export interface FanqieReaderSyncOptions {
  api: DesktopApi;
  isMountedRef: RefObject<boolean>;
  activeLiveUrl: string | null;
  /** 依赖它：点同一章时 URL 不变，但对象变了，阅读窗口要再提到最前 */
  readerTarget: ReaderTarget | null;
  readerLoadSeqRef: RefObject<number>;
  readerRetryTick: number;
  setReaderLoading: Dispatch<SetStateAction<boolean>>;
  setReaderError: Dispatch<SetStateAction<string | null>>;
}

/** 在独立的番茄阅读窗口里打开当前章节（同名窗口已开着就跳转并提到最前） */
export function useFanqieReaderSync({
  api,
  isMountedRef,
  activeLiveUrl,
  readerTarget,
  readerLoadSeqRef,
  readerRetryTick,
  setReaderLoading,
  setReaderError,
}: FanqieReaderSyncOptions): void {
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

    const isCurrent = (): boolean => !cancelled && isMountedRef.current && readerLoadSeqRef.current === seq;

    void (async (): Promise<void> => {
      try {
        const res = await api.openInAppReader({ url: activeLiveUrl, bounds: UNUSED_READER_BOUNDS });
        if (!isCurrent()) {
          return;
        }
        if (!res.ok) {
          setReaderError(res.error.message);
        }
      } catch (err: unknown) {
        if (!isCurrent()) {
          return;
        }
        setReaderError(err instanceof Error ? err.message : '阅读窗口打开异常');
      } finally {
        if (isCurrent()) {
          setReaderLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeLiveUrl, api, readerTarget, readerRetryTick]);
}
