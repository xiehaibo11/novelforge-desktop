import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import { extractChaptersFromPlainText } from '@shared/directoryDigest';
import type { DeconstructedBook } from '@shared/types';

export interface ImportOwnTextState {
  readonly importingOwnText: boolean;
  readonly handleImportOwnTextForDeconstruct: () => Promise<void>;
}

interface UseImportOwnTextParams {
  readonly api: DesktopApi;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
  readonly isMountedRef: { current: boolean };
  readonly useLlm: boolean;
  readonly hasLlmConfigured: boolean;
  readonly onBookDeconstructed: ((book: DeconstructedBook) => void) | undefined;
  readonly setSelectedIds: Dispatch<SetStateAction<string[]>>;
}

export function useImportOwnText({
  api,
  onNotify,
  isMountedRef,
  useLlm,
  hasLlmConfigured,
  onBookDeconstructed,
  setSelectedIds,
}: UseImportOwnTextParams): ImportOwnTextState {
  const [importingOwnText, setImportingOwnText] = useState<boolean>(false);

  async function handleImportOwnTextForDeconstruct(): Promise<void> {
    setImportingOwnText(true);
    try {
      const importRes = await api.importTextFile();
      if (!isMountedRef.current) {
        return;
      }
      if (!importRes.ok) {
        onNotify(`导入自有文本失败：${importRes.error.message}`, 'error');
        return;
      }
      if (!importRes.data) {
        return;
      }

      const { fileName, content } = importRes.data;
      const cleanTitle = fileName.replace(/\.(txt|md|json|csv)$/i, '').trim() || '自有文本样本';
      const abstractPreview = content.replace(/\s+/g, ' ').trim().slice(0, 180);
      const parsedPlain = extractChaptersFromPlainText(content);

      const deconstructRes = await api.deconstructBook({
        book: {
          bookId: `local-own-${Date.now()}`,
          title: cleanTitle,
          author: '自有文本 / 拆书笔记',
          category: '自有文本拆书',
          tags: ['自有文本', '深度拆解'],
          abstract: abstractPreview || '导入的自有小说草稿或个人拆书笔记',
          sampleText: content.slice(0, 4800),
          ...(parsedPlain.chapters.length > 0
            ? {
                sourceChapterCount: parsedPlain.chapters.length,
                sourceVolumes: parsedPlain.volumes,
                sourceChapters: parsedPlain.chapters,
              }
            : {}),
        },
        useLlm: useLlm && hasLlmConfigured,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (deconstructRes.ok) {
        onBookDeconstructed?.(deconstructRes.data);
        setSelectedIds((prev) =>
          prev.includes(deconstructRes.data.id) ? prev : [deconstructRes.data.id, ...prev],
        );
        onNotify(
          `已导入并深度拆书《${deconstructRes.data.title.replace(/^《|》$/g, '')}》，并已自动勾选参与融书`,
          'success',
        );
      } else {
        onNotify(`自有文本拆书失败：${deconstructRes.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      onNotify(err instanceof Error ? err.message : '导入拆书过程发生异常', 'error');
    } finally {
      if (isMountedRef.current) {
        setImportingOwnText(false);
      }
    }
  }

  return { importingOwnText, handleImportOwnTextForDeconstruct };
}
