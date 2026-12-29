import type { DesktopApi } from '@shared/ipc';
import { buildDirectoryDeconstructFields } from '@shared/directoryDigest';
import type { DeconstructedBook, FanqieBook } from '@shared/types';
import type { DeconstructTarget } from './useBookDeconstruct';
import type { RadarNotify, RadarViewState } from './types';

export interface TrendLaunch {
  readonly handleLaunchProjectFromTrend: () => Promise<void>;
}

interface UseTrendProjectLaunchParams {
  readonly state: RadarViewState;
  readonly api: DesktopApi;
  readonly visibleBooks: FanqieBook[];
  readonly deconstructedBooks: readonly DeconstructedBook[];
  readonly handleDeconstructBook: (book: DeconstructTarget) => Promise<DeconstructedBook | null>;
  readonly onJumpToFusionWithBooks: (deconstructedIds: string[]) => void;
  readonly onNotify: RadarNotify;
}

/** 拿当前榜单第一本当对标书：带全书目录拆解，再直接带去融书台，由 AI 归纳蓝图和书名 */
export function useTrendProjectLaunch({
  state,
  api,
  visibleBooks,
  deconstructedBooks,
  handleDeconstructBook,
  onJumpToFusionWithBooks,
  onNotify,
}: UseTrendProjectLaunchParams): TrendLaunch {
  const { isMountedRef, setCreatingFromTrend } = state;
  async function handleLaunchProjectFromTrend(): Promise<void> {
    const topBook = visibleBooks[0];
    if (!topBook) return;
    const existing = deconstructedBooks.find((b) => b.bookId === topBook.bookId);
    if (existing) {
      onNotify(`《${topBook.title.replace(/[《》]/g, '')}》已拆过，直接带去融书台`, 'info');
      onJumpToFusionWithBooks([existing.id]);
      return;
    }
    setCreatingFromTrend(true);
    try {
      // 目录拉不到也照样拆，只是少了章节资产
      const dirRes = await api.fetchFanqieDirectory(topBook.bookId, false).catch(() => null);
      if (!isMountedRef.current) return;
      const directory = dirRes?.ok ? dirRes.data : null;
      const saved = await handleDeconstructBook({ ...topBook, ...buildDirectoryDeconstructFields({ book: topBook, directory }) });
      if (saved && isMountedRef.current) onJumpToFusionWithBooks([saved.id]);
    } finally {
      if (isMountedRef.current) {
        setCreatingFromTrend(false);
      }
    }
  }

  return { handleLaunchProjectFromTrend };
}
