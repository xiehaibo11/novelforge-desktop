import { useMemo } from 'react';
import { countWords } from './writerStudioHelpers';
import type { WriterStudioViewProps, WriterStudioBaseState, WriterStudioDerivedState } from './writerStudioTypes';

export function useWriterStudioDerived(ctx: WriterStudioViewProps & WriterStudioBaseState): WriterStudioDerivedState {
  const {
    chapters, foreshadows, fusionHistory, targetChapterWords, selectedImportBpId, activeChapter, draftChapterId, draftTitle, draftStatus,
    draftHook, draftConflict, draftPayoff, draftMeme, draftSceneBeats, draftContent,
  } = ctx;
  const draftBeatsJson = useMemo(() => JSON.stringify(draftSceneBeats), [draftSceneBeats]);
  const activeBeatsJson = useMemo(
    () => JSON.stringify(activeChapter?.sceneBeats ?? []),
    [activeChapter?.sceneBeats],
  );
  const isDirty = Boolean(
    activeChapter &&
      draftChapterId === activeChapter.id &&
      (draftTitle !== activeChapter.title ||
        draftStatus !== activeChapter.status ||
        draftHook !== activeChapter.outlineHook ||
        draftConflict !== activeChapter.outlineConflict ||
        draftPayoff !== activeChapter.outlinePayoff ||
        draftMeme !== activeChapter.memeLine ||
        draftBeatsJson !== activeBeatsJson ||
        draftContent !== activeChapter.content),
  );

  // 其余章节的字数只在章节列表变化时重算；打字时只数当前章，不随全书变长而变慢
  const otherChaptersWords = useMemo(
    () => chapters.reduce((sum, ch) => (ch.id === activeChapter?.id ? sum : sum + countWords(ch.content)), 0),
    [activeChapter?.id, chapters],
  );

  const currentChapterWords = countWords(draftContent);
  const totalBookWords = otherChaptersWords + (activeChapter ? currentChapterWords : 0);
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
