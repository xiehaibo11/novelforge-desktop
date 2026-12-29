import type { DesktopApi } from '@shared/ipc';
import type { DeconstructedBook, FanqieBook } from '@shared/types';
import { formatBookLabel } from './formatters';
import type { RadarNotify, RadarViewState } from './types';

export type DeconstructTarget = FanqieBook | {
  bookId: string;
  title: string;
  author: string;
  category: string;
  tags: string[];
  abstract: string;
  sampleText?: string;
  sourceChapterCount?: number;
  sourceVolumes?: readonly string[];
  sourceChapters?: readonly { readonly order: number; readonly title: string; readonly volumeName?: string }[];
};

export interface BookDeconstruct {
  readonly handleDeconstructBook: (book: DeconstructTarget) => Promise<DeconstructedBook | null>;
  readonly handleImportTxtDeconstruct: () => Promise<void>;
}

interface UseUseBookDeconstructParams {
  readonly state: RadarViewState;
  readonly api: DesktopApi;
  readonly onBookDeconstructed: (book: DeconstructedBook) => void;
  readonly onNotify: RadarNotify;
  readonly onJumpToFusion: () => void;
  readonly onJumpToFusionWithBooks: (deconstructedIds: string[]) => void;
}

export function useBookDeconstruct({ state, api, onBookDeconstructed, onNotify, onJumpToFusion, onJumpToFusionWithBooks }: UseUseBookDeconstructParams): BookDeconstruct {
  const { isMountedRef, useLlmDeconstruct, deconstructingIds, setDeconstructingIds, setImportingTxt } = state;
  async function handleDeconstructBook(book: DeconstructTarget): Promise<DeconstructedBook | null> {
    if (deconstructingIds.includes(book.bookId)) {
      return null;
    }
    setDeconstructingIds((prev) => [...prev, book.bookId]);
    try {
      const res = await api.deconstructBook({
        book: {
          bookId: book.bookId,
          title: book.title,
          author: book.author,
          category: book.category,
          tags: book.tags,
          abstract: book.abstract,
          sampleText: book.sampleText,
          ...('sourceChapterCount' in book && typeof book.sourceChapterCount === 'number'
            ? { sourceChapterCount: book.sourceChapterCount }
            : {}),
          ...('sourceVolumes' in book && Array.isArray(book.sourceVolumes)
            ? { sourceVolumes: [...book.sourceVolumes] }
            : {}),
          ...('sourceChapters' in book && Array.isArray(book.sourceChapters)
            ? { sourceChapters: [...book.sourceChapters] }
            : {}),
        },
        useLlm: useLlmDeconstruct,
      });
      if (!isMountedRef.current) {
        return null;
      }
      if (res.ok) {
        onBookDeconstructed(res.data);
        onNotify(`已拆书入库：${formatBookLabel(res.data.title)}`, 'success', {
          label: '去融书台 →',
          onClick: () => onJumpToFusionWithBooks([res.data.id]),
        });
        return res.data;
      }
      onNotify(`拆书失败：${res.error.message}`, 'error');
      return null;
    } catch (err: unknown) {
      if (isMountedRef.current) {
        onNotify(err instanceof Error ? err.message : '拆书分析异常', 'error');
      }
      return null;
    } finally {
      if (isMountedRef.current) {
        setDeconstructingIds((prev) => prev.filter((id) => id !== book.bookId));
      }
    }
  }

  async function handleImportTxtDeconstruct(): Promise<void> {
    setImportingTxt(true);
    try {
      const importRes = await api.importTextFile();
      if (!isMountedRef.current) {
        return;
      }
      if (!importRes.ok) {
        onNotify(`导入文本失败：${importRes.error.message}`, 'error');
        return;
      }
      if (!importRes.data) {
        return;
      }

      const { fileName, content } = importRes.data;
      const cleanTitle = fileName.replace(/\.(txt|md|json|csv)$/i, '').trim() || '本地导入样章';
      const abstractPreview = content.replace(/\s+/g, ' ').trim().slice(0, 180);

      const deconstructRes = await api.deconstructBook({
        book: {
          bookId: `local-import-${Date.now()}`,
          title: cleanTitle,
          author: '本地样章导入',
          category: '自定义拆书',
          tags: ['本地导入', '样章拆解'],
          abstract: abstractPreview || '本地导入的小说文本样本',
          sampleText: content,
        },
        useLlm: useLlmDeconstruct,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (deconstructRes.ok) {
        onBookDeconstructed(deconstructRes.data);
        onNotify(`已导入并拆书入库：${formatBookLabel(deconstructRes.data.title)}`, 'success', {
          label: '前往融书台 →',
          onClick: onJumpToFusion,
        });
      } else {
        onNotify(`本地 TXT 拆书失败：${deconstructRes.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '导入拆书过程发生异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setImportingTxt(false);
      }
    }
  }

  return {
    handleDeconstructBook,
    handleImportTxtDeconstruct,
  };
}
