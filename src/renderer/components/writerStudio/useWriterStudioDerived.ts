import { useMemo } from 'react';
import { countWords } from './writerStudioHelpers';
import type { WriterStudioViewProps, WriterStudioBaseState, WriterStudioDerivedState } from './writerStudioTypes';

export function useWriterStudioDerived(ctx: WriterStudioViewProps & WriterStudioBaseState): WriterStudioDerivedState {
  const {
    chapters, foreshadows, fusionHistory, targetChapterWords, selectedImportBpId, activeChapter, draftTitle, draftStatus,
    draftHook, draftConflict, draftPayoff, draftMeme, draftSceneBeats, draftContent,
  } = ctx;
  const isDirty = Boolean(
    activeChapter &&
      (draftTitle !== activeChapter.title ||
        draftStatus !== activeChapter.status ||
        draftHook !== activeChapter.outlineHook ||
        draftConflict !== activeChapter.outlineConflict ||
        draftPayoff !== activeChapter.outlinePayoff ||
        draftMeme !== activeChapter.memeLine ||
        JSON.stringify(draftSceneBeats) !== JSON.stringify(activeChapter.sceneBeats ?? []) ||
        draftContent !== activeChapter.content),
  );

  const totalBookWords = useMemo(
    () =>
      chapters.reduce((sum, ch) => {
        if (activeChapter && ch.id === activeChapter.id) {
          return sum + countWords(draftContent);
        }
        return sum + countWords(ch.content);
      }, 0),
    [activeChapter, chapters, draftContent],
  );

  const currentChapterWords = countWords(draftContent);
  const targetPct = Math.min(100, Math.round((currentChapterWords / targetChapterWords) * 100));
  const chapterGoalReached = currentChapterWords >= Math.round(targetChapterWords * 0.9);
  const chapterBloated =
    targetChapterWords >= 2000 && currentChapterWords > Math.round(targetChapterWords * 1.32);
  const remainingWordsToTarget = Math.max(0, targetChapterWords - currentChapterWords);
  const openForeshadowCount = foreshadows.filter((f) => f.status === 'open').length;
  const selectedImportBlueprint =
    fusionHistory.find((bp) => bp.id === selectedImportBpId) ?? fusionHistory[0] ?? null;

  const previousChapter = useMemo(() => {
    if (!activeChapter) return null;
    const idx = chapters.findIndex((c) => c.id === activeChapter.id);
    return idx > 0 ? chapters[idx - 1] : null;
  }, [activeChapter, chapters]);

  const nextChapter = useMemo(() => {
    if (!activeChapter) return null;
    const idx = chapters.findIndex((c) => c.id === activeChapter.id);
    return idx >= 0 && idx < chapters.length - 1 ? chapters[idx + 1] : null;
  }, [activeChapter, chapters]);


  return {
    isDirty,
    totalBookWords,
    currentChapterWords,
    targetPct,
    chapterGoalReached,
    chapterBloated,
    remainingWordsToTarget,
    openForeshadowCount,
    selectedImportBlueprint,
    previousChapter,
    nextChapter,
  };
}
