import { useCallback } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { DeconstructedBook, FusionBlueprint } from '@shared/types';
import type { AppNotify } from './appTypes';
import type { AppSession } from './useAppSession';

export interface LibraryActions {
  readonly handleBookDeconstructed: (book: DeconstructedBook) => void;
  readonly handleRemoveDeconstructedBook: (id: string) => Promise<void>;
  readonly handleClearDeconstructedBooks: () => Promise<void>;
  readonly handleRemoveFusionBlueprint: (id: string) => Promise<void>;
  readonly handleClearFusionHistory: () => Promise<void>;
  readonly handleBlueprintGenerated: (blueprint: FusionBlueprint) => void;
}

export function useLibraryActions(api: DesktopApi, session: AppSession, notify: AppNotify): LibraryActions {
  const { isMountedRef, setWorkspace } = session;
  const handleBookDeconstructed = useCallback((book: DeconstructedBook): void => {
    setWorkspace((prev) => {
      if (!prev) {
        return prev;
      }
      const filtered = prev.deconstructedBooks.filter(
        (item) => item.id !== book.id && item.bookId !== book.bookId
      );
      return {
        ...prev,
        deconstructedBooks: [book, ...filtered],
      };
    });
  }, []);
  const handleRemoveDeconstructedBook = useCallback(
    async (id: string): Promise<void> => {
      try {
        const res = await api.removeDeconstructedBook(id);
        if (!isMountedRef.current) {
          return;
        }
        if (res.ok) {
          setWorkspace((prev) => (prev ? { ...prev, deconstructedBooks: res.data } : prev));
          notify('已从拆书资产库移除该作品', 'info');
        } else {
          notify(`移除失败：${res.error.message}`, 'error');
        }
      } catch (err: unknown) {
        if (!isMountedRef.current) {
          return;
        }
        notify(err instanceof Error ? err.message : '移除拆书记录异常', 'error');
      }
    },
    [api, notify]
  );
  const handleClearDeconstructedBooks = useCallback(async (): Promise<void> => {
    const res = await api.clearDeconstructedBooks();
    if (!isMountedRef.current) return;
    if (res.ok) {
      setWorkspace((prev) => (prev ? { ...prev, deconstructedBooks: res.data } : prev));
      notify('已清空全部拆书资产库', 'success');
    } else {
      notify(`清空拆书失败：${res.error.message}`, 'error');
    }
  }, [api, notify]);
  const handleRemoveFusionBlueprint = useCallback(
    async (id: string): Promise<void> => {
      const res = await api.removeFusionBlueprint(id);
      if (!isMountedRef.current) return;
      if (res.ok) {
        setWorkspace((prev) => (prev ? { ...prev, fusionHistory: res.data } : prev));
        notify('已删除该条历史融书蓝图', 'info');
      } else {
        notify(`删除蓝图失败：${res.error.message}`, 'error');
      }
    },
    [api, notify],
  );
  const handleClearFusionHistory = useCallback(async (): Promise<void> => {
    const res = await api.clearFusionHistory();
    if (!isMountedRef.current) return;
    if (res.ok) {
      setWorkspace((prev) => (prev ? { ...prev, fusionHistory: res.data } : prev));
      notify('已清空全部历史融书蓝图', 'success');
    } else {
      notify(`清空历史蓝图失败：${res.error.message}`, 'error');
    }
  }, [api, notify]);
  const handleBlueprintGenerated = useCallback((blueprint: FusionBlueprint): void => {
    setWorkspace((prev) => {
      if (!prev) {
        return prev;
      }
      const deduped = prev.fusionHistory.filter((item) => item.id !== blueprint.id);
      return {
        ...prev,
        fusionHistory: [blueprint, ...deduped],
      };
    });
  }, []);
  return {
    handleBookDeconstructed,
    handleRemoveDeconstructedBook,
    handleClearDeconstructedBooks,
    handleRemoveFusionBlueprint,
    handleClearFusionHistory,
    handleBlueprintGenerated,
  };
}
