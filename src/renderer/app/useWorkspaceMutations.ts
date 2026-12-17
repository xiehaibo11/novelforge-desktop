import { useCallback } from 'react';
import { DEFAULT_PROJECT, PRESET_TITLE_IDEAS } from '@shared/constants';
import type { AppSettings, ChapterItem, CharacterCard, DramaEpisode, ForeshadowItem, NovelProject, StoryLedger, WorkspaceState } from '@shared/types';
import type { AppSession } from './useAppSession';

export interface WorkspaceMutations {
  readonly handleProjectUpdated: (updated: NovelProject) => void;
  readonly applyNewWorkspaceSnapshot: (next: WorkspaceState) => void;
  readonly handleChaptersSaved: (nextChapters: ChapterItem[]) => void;
  readonly handleCharactersSaved: (nextCharacters: CharacterCard[]) => void;
  readonly handleForeshadowsSaved: (nextForeshadows: ForeshadowItem[]) => void;
  readonly handleStoryLedgerSaved: (nextLedger: StoryLedger) => void;
  readonly handleDramaEpisodesUpdated: (nextEpisodes: DramaEpisode[]) => void;
  readonly handleSettingsSaved: (nextSettings: AppSettings) => void;
}

export function useWorkspaceMutations(session: AppSession): WorkspaceMutations {
  const { setWorkspace, setIsEditingTitle, setTitleDraft, setVideoInitialChapterId,
    setWorkspaceResetVersion, setTitleIdeas, setHasGeneratedTitles, setDeAiEditorText,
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
    setActiveChapterId(next.chapters[0]?.id ?? null);
    setLinkedDeAiChapterId(next.chapters[0]?.id ?? null);
    setDeAiEditorText(next.chapters[0]?.content || next.project.draftText || '');
    const linkedBp = next.project.sourceBlueprintId
      ? next.fusionHistory.find((bp) => bp.id === next.project.sourceBlueprintId)
      : undefined;
    if (linkedBp && linkedBp.recommendedTitles.length > 0) {
      setTitleIdeas(linkedBp.recommendedTitles);
      setHasGeneratedTitles(true);
    } else if (next.project.id === DEFAULT_PROJECT.id) {
      setTitleIdeas([...PRESET_TITLE_IDEAS]);
      setHasGeneratedTitles(false);
    } else {
      setTitleIdeas([]);
      setHasGeneratedTitles(false);
    }
    setWorkspaceResetVersion((v) => v + 1);
    setProjectMenuOpen(false);
  }, []);
  const handleChaptersSaved = useCallback((nextChapters: ChapterItem[]): void => {
    setWorkspace((prev) => {
      if (!prev) return prev;
      const totalWords = nextChapters.reduce(
        (sum, ch) => sum + ch.content.replace(/\s+/g, '').length,
        0,
      );
      return {
        ...prev,
        chapters: nextChapters,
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
