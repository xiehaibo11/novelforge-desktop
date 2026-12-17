import { useCallback, useMemo, useRef, useState } from 'react';
import { INITIAL_RENDER_COUNT, estimateUpdateCadence, buildDirectoryExportMarkdown } from './drawerHelpers';
import type { Dispatch, SetStateAction, RefObject } from 'react';
import type { DesktopApi } from '@shared/ipc';
import { buildFullBookDirectoryDigest, isFullBookUnlocked, isRealDirectorySource } from '@shared/directoryDigest';
import type { DeconstructRequest, FanqieBook, FanqieBookDirectoryResponse, FanqieChapterMeta } from '@shared/types';

export interface FanqieDirectoryOptions {
  api: DesktopApi;
  book: FanqieBook;
  isMountedRef: RefObject<boolean>;
  onNotify: (
    message: string,
    level?: 'success' | 'info' | 'error',
    action?: { label: string; onClick: () => void },
  ) => void;
  onDeconstructBook: (book: FanqieBook | DeconstructRequest['book']) => Promise<void>;
  readerNotes: string;
  setNotesSyncedHint: Dispatch<SetStateAction<string | null>>;
}

export interface FanqieDirectoryState {
  directory: FanqieBookDirectoryResponse | null;
  loading: boolean;
  errorMsg: string | null;
  loadDirectory: (forceRefresh: boolean) => Promise<void>;
  chapterQuery: string;
  setChapterQuery: Dispatch<SetStateAction<string>>;
  selectedVolume: string;
  setSelectedVolume: Dispatch<SetStateAction<string>>;
  freeOnly: boolean;
  setFreeOnly: Dispatch<SetStateAction<boolean>>;
  descending: boolean;
  setDescending: Dispatch<SetStateAction<boolean>>;
  setRenderLimit: Dispatch<SetStateAction<number>>;
  exportingDir: boolean;
  filteredChapters: FanqieChapterMeta[];
  displayedChapters: FanqieChapterMeta[];
  updateCadence: string | null;
  handleDeconstructWithDirectory: () => Promise<void>;
  handleExportDirectory: () => Promise<void>;
  allChaptersUnlocked: boolean;
}

export function useFanqieDirectory({
  api,
  book,
  isMountedRef,
  onNotify,
  onDeconstructBook,
  readerNotes,
  setNotesSyncedHint,
}: FanqieDirectoryOptions): FanqieDirectoryState {
  const requestSeqRef = useRef<number>(0);
  const [directory, setDirectory] = useState<FanqieBookDirectoryResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [chapterQuery, setChapterQuery] = useState<string>('');
  const [selectedVolume, setSelectedVolume] = useState<string>('ALL');
  const [freeOnly, setFreeOnly] = useState<boolean>(false);
  const [descending, setDescending] = useState<boolean>(false);
  const [renderLimit, setRenderLimit] = useState<number>(INITIAL_RENDER_COUNT);
  const [exportingDir, setExportingDir] = useState<boolean>(false);

  const loadDirectory = useCallback(
    async (forceRefresh: boolean): Promise<void> => {
      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await api.fetchFanqieDirectory(book.bookId, forceRefresh);
        if (!isMountedRef.current || requestSeqRef.current !== seq) {
          return;
        }
        if (res.ok) {
          setDirectory(res.data);
          setSelectedVolume('ALL');
          setRenderLimit(INITIAL_RENDER_COUNT);
        } else {
          setErrorMsg(res.error.message);
        }
      } catch (err: unknown) {
        if (!isMountedRef.current || requestSeqRef.current !== seq) {
          return;
        }
        setErrorMsg(err instanceof Error ? err.message : '加载公开章节目录失败');
      } finally {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setLoading(false);
        }
      }
    },
    [api, book.bookId],
  );

  const filteredChapters = useMemo(() => {
    if (!directory) {
      return [];
    }
    const q = chapterQuery.trim().toLowerCase();
    const list = directory.chapters.filter((ch) => {
      if (selectedVolume !== 'ALL' && ch.volumeName !== selectedVolume) {
        return false;
      }
      if (freeOnly && !ch.isFreeWebPreview) {
        return false;
      }
      if (q.length > 0) {
        const hay = `${ch.order} 第${ch.order}章 ${ch.title} ${ch.volumeName}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
    return descending ? [...list].reverse() : list;
  }, [chapterQuery, descending, directory, freeOnly, selectedVolume]);

  const displayedChapters = useMemo(
    () => filteredChapters.slice(0, renderLimit),
    [filteredChapters, renderLimit],
  );

  const updateCadence = useMemo(
    () => (directory ? estimateUpdateCadence(directory.chapters) : null),
    [directory],
  );

  const allChaptersUnlocked = useMemo(() => isFullBookUnlocked(directory), [directory]);

  async function handleDeconstructWithDirectory(): Promise<void> {
    // 离线快照目录是内置示例章纲，不得进入拆书资产
    const realDirectory = directory && isRealDirectorySource(directory.source) ? directory : null;
    const fullDigest = buildFullBookDirectoryDigest({
      book,
      directory: realDirectory,
      userNotes: readerNotes,
      updateCadence: realDirectory ? updateCadence : null,
    });
    const sourceChapters = realDirectory?.chapters.slice(0, 2000).map((ch) => ({
      order: ch.order,
      title: ch.title,
      volumeName: ch.volumeName,
    }));

    await onDeconstructBook({
      ...book,
      ...(fullDigest ? { sampleText: fullDigest } : {}),
      ...(realDirectory && realDirectory.totalChapters > 0
        ? {
            sourceChapterCount: realDirectory.totalChapters,
            sourceVolumes: [...realDirectory.volumes],
            sourceChapters,
          }
        : {}),
    });

    if (isMountedRef.current) {
      const totalCh = realDirectory?.totalChapters ?? 0;
      const hasNotes = readerNotes.trim().length > 0;
      setNotesSyncedHint(
        totalCh > 0
          ? `已同步全书 ${totalCh} 章目录${hasNotes ? ' + 个人拆书笔记' : ''}入库`
          : hasNotes
            ? '已同步个人拆书笔记入库'
            : '已拆书入库',
      );
    }
  }

  async function handleExportDirectory(): Promise<void> {
    if (!directory || directory.chapters.length === 0) {
      return;
    }
    setExportingDir(true);
    try {
      const safeTitle = book.title.replace(/[《》\\/:*?"<>|]/g, '').trim() || book.bookId;
      const res = await api.exportTextFile({
        defaultFileName: `${safeTitle}-公开章节目录.md`,
        content: buildDirectoryExportMarkdown(book, directory),
        extension: 'md',
      });
      if (!isMountedRef.current) {
        return;
      }
      if (!res.ok) {
        onNotify(`导出目录失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(`公开章节目录已导出：${res.data.savedPath}`, 'success');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      onNotify(err instanceof Error ? err.message : '导出目录异常', 'error');
    } finally {
      if (isMountedRef.current) {
        setExportingDir(false);
      }
    }
  }

  return {
    directory,
    loading,
    errorMsg,
    loadDirectory,
    chapterQuery,
    setChapterQuery,
    selectedVolume,
    setSelectedVolume,
    freeOnly,
    setFreeOnly,
    descending,
    setDescending,
    setRenderLimit,
    exportingDir,
    filteredChapters,
    displayedChapters,
    updateCadence,
    handleDeconstructWithDirectory,
    handleExportDirectory,
    allChaptersUnlocked,
  };
}
