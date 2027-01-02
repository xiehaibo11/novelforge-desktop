import { useCallback } from 'react';
import type { AppSettings, ChapterItem, CharacterCard, DramaEpisode, ForeshadowItem, NovelProject, StoryLedger, WorkspaceState } from '@shared/types';
import { resumeChapterId } from '../components/writerStudio/writerStudioHelpers';
import { reconcileChapterEvents } from '@shared/chapterMemory';
import { chapterMetrics } from './chapterMetrics';
import type { AppSession } from './useAppSession';

export interface WorkspaceMutations {
  readonly handleProjectUpdated: (updated: NovelProject) => void;
  readonly applyNewWorkspaceSnapshot: (next: WorkspaceState) => void;
  /** 传了 projectId 时，只有当前还是那本书才更新，防止耗时任务的结果写进别的书 */
  readonly handleChaptersSaved: (nextChapters: ChapterItem[], projectId?: string) => void;
  readonly handleCharactersSaved: (nextCharacters: CharacterCard[]) => void;
  readonly handleForeshadowsSaved: (nextForeshadows: ForeshadowItem[]) => void;
  readonly handleStoryLedgerSaved: (nextLedger: StoryLedger) => void;
  readonly handleDramaEpisodesUpdated: (nextEpisodes: DramaEpisode[]) => void;
  readonly handleSettingsSaved: (nextSettings: AppSettings) => void;
}

export function useWorkspaceMutations(session: AppSession): WorkspaceMutations {
  const { setWorkspace, setIsEditingTitle, setTitleDraft, setVideoInitialChapterId,
    setWorkspaceResetVersion, setDeAiEditorText,
    setActiveChapterId, setLinkedDeAiChapterId, setPreferredTargetWords, setAutoWriteChapterId,
    setProjectMenuOpen } = session;
  const handleProjectUpdated = useCallback((updated: NovelProject): void => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            project: updated,
            projects: prev.projects.map((p) =>
              p.id === updated.id
                ? {
                    ...p,
                    title: updated.title,
                    subtitle: updated.subtitle,
                    targetPlatform: updated.targetPlatform,
                    updatedAt: updated.updatedAt,
                  }
                : p,
            ),
          }
        : prev,
    );
    setTitleDraft(updated.title);
  }, []);
  const applyNewWorkspaceSnapshot = useCallback((next: WorkspaceState): void => {
    setWorkspace(next);
    setTitleDraft(next.project.title);
    setIsEditingTitle(false);
    setAutoWriteChapterId(null);
    setVideoInitialChapterId(null);
    setPreferredTargetWords(next.project.targetChapterWords ?? 4000);
    setActiveChapterId(resumeChapterId(next.chapters));
    setLinkedDeAiChapterId(next.chapters[0]?.id ?? null);
    setDeAiEditorText(next.chapters[0]?.content || next.project.draftText || '');
    setWorkspaceResetVersion((v) => v + 1);
    setProjectMenuOpen(false);
  }, []);
  const handleChaptersSaved = useCallback((nextChapters: ChapterItem[], projectId?: string): void => {
    setWorkspace((prev) => {
      if (!prev || (projectId && prev.project.id !== projectId)) return prev;
      const totalWords = chapterMetrics(nextChapters).total;
      return {
        ...prev,
        chapters: nextChapters,
        storyLedger: reconcileChapterEvents(prev.storyLedger, prev.chapters, nextChapters),
        projects: prev.projects.map((p) =>
          p.id === prev.project.id
            ? { ...p, chapterCount: nextChapters.length, totalWordCount: totalWords }
            : p,
        ),
      };
    });
  }, []);
  const handleCharactersSaved = useCallback((nextCharacters: CharacterCard[]): void => {
    setWorkspace((prev) => (prev ? { ...prev, characters: nextCharacters } : prev));
  }, []);
  const handleForeshadowsSaved = useCallback((nextForeshadows: ForeshadowItem[]): void => {
    setWorkspace((prev) => (prev ? { ...prev, foreshadows: nextForeshadows } : prev));
  }, []);
  const handleStoryLedgerSaved = useCallback((nextLedger: StoryLedger): void => {
    setWorkspace((prev) => (prev ? { ...prev, storyLedger: nextLedger } : prev));
  }, []);
  const handleDramaEpisodesUpdated = useCallback((nextEpisodes: DramaEpisode[]): void => {
    setWorkspace((prev) => (prev ? { ...prev, dramaEpisodes: nextEpisodes } : prev));
  }, []);
  const handleSettingsSaved = useCallback((nextSettings: AppSettings): void => {
    setWorkspace((prev) => (prev ? { ...prev, settings: nextSettings } : prev));
  }, []);
  return {
    handleProjectUpdated,
    applyNewWorkspaceSnapshot,
    handleChaptersSaved,
    handleCharactersSaved,
    handleForeshadowsSaved,
    handleStoryLedgerSaved,
    handleDramaEpisodesUpdated,
    handleSettingsSaved,
  };
}
