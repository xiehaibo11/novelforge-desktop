import { useCallback } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { ChapterItem } from '@shared/types';
import type { AppNotify } from './appTypes';
import type { AppSession } from './useAppSession';

export interface DeAiBridge {
  readonly handleSendChapterToDeAi: (chapter: ChapterItem) => void;
  readonly handleWriteBackToChapter: (chapterId: string, content: string, aiScore?: number) => Promise<void>;
  readonly handleSendToDeAi: (openingSample: string) => void;
  readonly handleChapterScored: (chapterId: string, content: string, aiScore: number) => void;
}

export function useDeAiBridge(
  api: DesktopApi,
  session: AppSession,
  notify: AppNotify,
  handleChaptersSaved: (nextChapters: ChapterItem[]) => void,
): DeAiBridge {
  const { isMountedRef, projectIdRef, workspace, setWorkspace, setActiveTab, setDeAiEditorText, setLinkedDeAiChapterId } = session;
  const handleSendChapterToDeAi = useCallback(
    (chapter: ChapterItem): void => {
      setLinkedDeAiChapterId(chapter.id);
      setDeAiEditorText(chapter.content);
      setActiveTab('deai');
      notify(`已将「${chapter.title}」送入去 AI 味实验室，精修后可一键写回该章`, 'success');
    },
    [notify],
  );
  const handleWriteBackToChapter = useCallback(
    async (chapterId: string, content: string, aiScore?: number): Promise<void> => {
      if (!workspace) return;
      const originProjectId = workspace.project.id;
      const nextChapters: ChapterItem[] = workspace.chapters.map((ch) =>
        ch.id === chapterId
          ? {
              ...ch,
              content,
              status: 'polished',
              ...(typeof aiScore === 'number' ? { aiScore: Math.round(aiScore) } : {}),
              updatedAt: new Date().toISOString(),
            }
          : ch,
      );
      const res = await api.saveChapters(nextChapters, originProjectId);
      if (!isMountedRef.current) return;
      if (res.ok) {
        const target = res.data.find((c) => c.id === chapterId);
        const title = target?.title ?? '目标章节';
        // 章节已按 originProjectId 落盘；若期间切书，不能用原书的章节列表替换当前书
        if (projectIdRef.current !== originProjectId) {
          notify(`已写回原作品的「${title}」，当前已切换作品，未刷新当前章节列表`, 'info');
          return;
        }
        handleChaptersSaved(res.data);
        notify(`已写回「${title}」并标记为已精修`, 'success');
      } else {
        notify(`写回章节失败：${res.error.message}`, 'error');
      }
    },
    [api, handleChaptersSaved, notify, projectIdRef, workspace],
  );
  const handleSendToDeAi = useCallback(
    (openingSample: string): void => {
      // 试写开篇不属于任何章节，清掉旧关联，免得采用时覆盖上次关联的章节
      setLinkedDeAiChapterId(null);
      setDeAiEditorText(openingSample);
      setActiveTab('deai');
      notify('试写开篇已送入去AI味实验室，可直接检测或一键去味', 'success');
    },
    [notify]
  );
  const handleChapterScored = useCallback(
    (chapterId: string, content: string, aiScore: number): void => {
      setWorkspace((prev) =>
        prev && {
          ...prev,
          chapters: prev.chapters.map((ch) => (ch.id === chapterId && ch.content === content ? { ...ch, aiScore } : ch)),
        },
      );
    },
    [setWorkspace],
  );
  return { handleSendChapterToDeAi, handleWriteBackToChapter, handleSendToDeAi, handleChapterScored };
}
