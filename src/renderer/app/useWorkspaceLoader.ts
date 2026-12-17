import { useCallback, useEffect } from 'react';
import { DEFAULT_PROJECT, PRESET_TITLE_IDEAS } from '@shared/constants';
import type { DesktopApi } from '@shared/ipc';
import type { AppSession } from './useAppSession';

export interface WorkspaceLoaderController {
  readonly loadWorkspaceData: () => Promise<void>;
}

export function useWorkspaceLoader(api: DesktopApi, session: AppSession): WorkspaceLoaderController {
  const { isMountedRef, setWorkspace, setLoadingWorkspace, setLoadError, setTitleDraft,
    setTitleIdeas, setHasGeneratedTitles, setDeAiEditorText, setActiveChapterId,
    setLinkedDeAiChapterId, setPreferredTargetWords } = session;
  const loadWorkspaceData = useCallback(async (): Promise<void> => {
    setLoadingWorkspace(true);
    setLoadError(null);
    try {
      const res = await api.loadWorkspace();
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        setWorkspace(res.data);
        setTitleDraft(res.data.project.title);
        setPreferredTargetWords(res.data.project.targetChapterWords ?? 4000);
        const linkedBp = res.data.project.sourceBlueprintId
          ? res.data.fusionHistory.find((bp) => bp.id === res.data.project.sourceBlueprintId)
          : undefined;
        if (linkedBp && linkedBp.recommendedTitles.length > 0) {
          setTitleIdeas(linkedBp.recommendedTitles);
          setHasGeneratedTitles(true);
        } else if (res.data.project.id === DEFAULT_PROJECT.id) {
          setTitleIdeas([...PRESET_TITLE_IDEAS]);
          setHasGeneratedTitles(false);
        } else {
          setTitleIdeas([]);
          setHasGeneratedTitles(false);
        }
        setActiveChapterId((prev) =>
          prev && res.data.chapters.some((c) => c.id === prev)
            ? prev
            : res.data.chapters[0]?.id ?? null,
        );
        setLinkedDeAiChapterId(res.data.chapters[0]?.id ?? null);
        setDeAiEditorText(res.data.chapters[0]?.content || res.data.project.draftText || '');
      } else {
        setLoadError(res.error.message);
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      setLoadError(err instanceof Error ? err.message : '加载本地工作区失败');
    } finally {
      if (isMountedRef.current) {
        setLoadingWorkspace(false);
      }
    }
  }, [api]);
  useEffect(() => {
    isMountedRef.current = true;
    void loadWorkspaceData();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadWorkspaceData]);
  return { loadWorkspaceData };
}
