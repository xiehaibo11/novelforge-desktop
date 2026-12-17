import { FANQIE_CATEGORIES } from '@shared/constants';
import type { DesktopApi } from '@shared/ipc';
import type { FanqieBatchResponse, FanqieBook, FanqieTrendStat } from '@shared/types';
import { formatBooksCsv, formatBooksMarkdown } from './formatters';
import type { RadarNotify, RadarViewState } from './types';

export interface BookExport {
  readonly handleExportBooks: (format: 'json' | 'csv' | 'md') => Promise<void>;
}

interface UseUseBookExportParams {
  readonly state: RadarViewState;
  readonly api: DesktopApi;
  readonly cachedBatchResponse: FanqieBatchResponse | null;
  readonly onNotify: RadarNotify;
  readonly visibleBooks: FanqieBook[];
  readonly activeCategoryStats: FanqieTrendStat[];
  readonly activeTagStats: FanqieTrendStat[];
}

export function useBookExport({ state, api, cachedBatchResponse, onNotify, visibleBooks, activeCategoryStats, activeTagStats }: UseUseBookExportParams): BookExport {
  const { isMountedRef, radarMode, channel, rankType, categoryId, searchQuery, setExportingFormat } = state;
  async function handleExportBooks(format: 'json' | 'csv' | 'md'): Promise<void> {
    if (visibleBooks.length === 0) {
      onNotify('当前没有可导出的书目数据', 'error');
      return;
    }
    setExportingFormat(format);
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      const modeName =
        radarMode === 'batch'
          ? '番茄全公开API聚合'
          : radarMode === 'category'
            ? `番茄分类-${FANQIE_CATEGORIES.find((c) => c.id === categoryId)?.name ?? categoryId}`
            : radarMode === 'search'
              ? `番茄公开搜书-${searchQuery}`
              : `番茄热榜-${channel}-${rankType}`;
      let content = '';
      if (format === 'json') {
        content = JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            mode: radarMode,
            totalBooks: visibleBooks.length,
            categoryStats: activeCategoryStats,
            tagStats: activeTagStats,
            ...(radarMode === 'batch' && cachedBatchResponse
              ? { sourceReports: cachedBatchResponse.sourceReports }
              : {}),
            books: visibleBooks,
          },
          null,
          2,
        );
      } else if (format === 'csv') {
        content = formatBooksCsv(visibleBooks);
      } else {
        content = formatBooksMarkdown(visibleBooks, activeCategoryStats, activeTagStats, modeName);
      }

      const res = await api.exportTextFile({
        defaultFileName: `${modeName}-${stamp}.${format}`,
        content,
        extension: format,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (!res.ok) {
        onNotify(`导出失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(`已导出 ${visibleBooks.length} 本书目数据至 ${res.data.savedPath}`, 'success');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      onNotify(err instanceof Error ? err.message : '导出书目异常', 'error');
    } finally {
      if (isMountedRef.current) {
        setExportingFormat(null);
      }
    }
  }

  return {
    handleExportBooks,
  };
}
