import { useMemo, useRef, useState } from 'react';
import type { ChapterItem, ChapterReviewReport, ChapterSceneBeat, ChapterStatus, CharacterCard, CharacterRole, ContinuationDirection, ForeshadowItem, StoryLedger, WriterProgressEvent } from '@shared/types';
import { DEFAULT_CHAPTER_TARGET_WORDS, BibleTab } from './constants';
import { countWords } from './writerStudioHelpers';
import type { WriterStudioViewProps, WriterStudioBaseState } from './writerStudioTypes';

export function useWriterStudioState(props: WriterStudioViewProps): WriterStudioBaseState {
  const {
    project, chapters, characters, foreshadows, storyLedger, fusionHistory, hasLlmConfigured, activeChapterId,
    preferredTargetWords,
  } = props;
  const isMountedRef = useRef<boolean>(true);
  const generatingChapterIdRef = useRef<string | null>(null);
  const stopRequestedRef = useRef<boolean>(false);
  const userToggledLlmRef = useRef<boolean>(false);
  const projectIdRef = useRef<string>(project.id);
  const latestBpHeadRef = useRef<string>(fusionHistory[0]?.id ?? '');
  const prevSyncedChapterRef = useRef<ChapterItem | null>(null);
  const lastSentDraftRef = useRef<ChapterItem | null>(null);
  projectIdRef.current = project.id;
  const [bibleTab, setBibleTab] = useState<BibleTab>('characters');
  const [showChapterRail, setShowChapterRail] = useState<boolean>(true);
  const [showBibleRail, setShowBibleRail] = useState<boolean>(true);
  const [chapterRailQuery, setChapterRailQuery] = useState<string>('');
  const [chapterRailVolume, setChapterRailVolume] = useState<string>('ALL');
  const [chapterRailLimit, setChapterRailLimit] = useState<number>(80);
  const [showOutlineCard, setShowOutlineCard] = useState<boolean>(
    () =>
      countWords(
        chapters.find((c) => c.id === activeChapterId)?.content ?? chapters[0]?.content ?? '',
      ) < 120,
  );
  const [showFusionOptions, setShowFusionOptions] = useState<boolean>(false);
  const [showAddCharForm, setShowAddCharForm] = useState<boolean>(false);
  const [showAddFsForm, setShowAddFsForm] = useState<boolean>(false);
  const [useLlm, setUseLlm] = useState<boolean>(hasLlmConfigured);
  const [direction, setDirection] = useState<ContinuationDirection>('fusion-auto');
  const [customContinuePrompt, setCustomContinuePrompt] = useState<string>('');
  const [injectFusionDna, setInjectFusionDna] = useState<boolean>(true);
  const [targetChapterWords, setTargetChapterWords] = useState<number>(
    preferredTargetWords ?? DEFAULT_CHAPTER_TARGET_WORDS,
  );
  const [selectedImportBpId, setSelectedImportBpId] = useState<string>(
    fusionHistory[0]?.id ?? '',
  );
  const [showLaunchModal, setShowLaunchModal] = useState<boolean>(false);
  const [launchModalInitialMode, setLaunchModalInitialMode] = useState<'new-project' | 'apply-current'>('apply-current');
  const [launchingBp, setLaunchingBp] = useState<boolean>(false);
  const [generatingNextOutline, setGeneratingNextOutline] = useState<boolean>(false);
  const [writerProgress, setWriterProgress] = useState<WriterProgressEvent | null>(null);

  const activeChapter: ChapterItem | null = useMemo(() => {
    if (chapters.length === 0) return null;
    return chapters.find((c) => c.id === activeChapterId) ?? chapters[0];
  }, [activeChapterId, chapters]);
  // Local editable buffer for currently selected chapter
  const [draftChapterId, setDraftChapterId] = useState<string | null>(activeChapter?.id ?? null);
  const [draftTitle, setDraftTitle] = useState<string>(activeChapter?.title ?? '');
  const [draftStatus, setDraftStatus] = useState<ChapterStatus>(activeChapter?.status ?? 'outline');
  const [draftHook, setDraftHook] = useState<string>(activeChapter?.outlineHook ?? '');
  const [draftConflict, setDraftConflict] = useState<string>(activeChapter?.outlineConflict ?? '');
  const [draftPayoff, setDraftPayoff] = useState<string>(activeChapter?.outlinePayoff ?? '');
  const [draftMeme, setDraftMeme] = useState<string>(activeChapter?.memeLine ?? '');
  const [draftSceneBeats, setDraftSceneBeats] = useState<ChapterSceneBeat[]>(
    activeChapter?.sceneBeats ?? [],
  );
  const [draftContent, setDraftContent] = useState<string>(activeChapter?.content ?? '');
  const [premiseDraft, setPremiseDraft] = useState<string>(project.premise);
  const [savingPremise, setSavingPremise] = useState<boolean>(false);
  const [autoDiscoverCast, setAutoDiscoverCast] = useState<boolean>(true);

  // Quality controls: auto scene-beat planning, Chief-Editor review, Story Ledger sync
  const [autoPlanBeats, setAutoPlanBeats] = useState<boolean>(true);
  const [planningBeats, setPlanningBeats] = useState<boolean>(false);
  const [reviewingChapter, setReviewingChapter] = useState<boolean>(false);
  const [revisingChapter, setRevisingChapter] = useState<boolean>(false);
  const [reviewReport, setReviewReport] = useState<ChapterReviewReport | null>(null);
  const [extractingLedger, setExtractingLedger] = useState<boolean>(false);
  const [savingLedger, setSavingLedger] = useState<boolean>(false);
  const [ledgerDraft, setLedgerDraft] = useState<StoryLedger>(storyLedger);
  const ledgerSaveTimerRef = useRef<number | null>(null);
  const [editingCharId, setEditingCharId] = useState<string | null>(null);
  const [editingCharName, setEditingCharName] = useState<string>('');

  // Character / Foreshadow creation inline forms
  const [newCharName, setNewCharName] = useState<string>('');
  const [newCharRole, setNewCharRole] = useState<CharacterRole>('ally');
  const [newCharArchetype, setNewCharArchetype] = useState<string>('');
  const [newCharCatchphrase, setNewCharCatchphrase] = useState<string>('');

  const [newFsTitle, setNewFsTitle] = useState<string>('');
  const [newFsDetail, setNewFsDetail] = useState<string>('');

  const [savingChapter, setSavingChapter] = useState<boolean>(false);
  const [generatingMode, setGeneratingMode] = useState<'expand' | 'fill' | 'continue' | null>(null);
  const [writingChapterId, setWritingChapterId] = useState<string | null>(null);
  const [genElapsedSec, setGenElapsedSec] = useState<number>(0);
  const [exportingType, setExportingType] = useState<'txt' | 'md' | null>(null);
  const [genWarning, setGenWarning] = useState<string | null>(null);
  const [confirmingResetMemory, setConfirmingResetMemory] = useState<boolean>(false);
  const [resettingMemory, setResettingMemory] = useState<boolean>(false);

  const chapterVolumes = useMemo(
    () =>
      Array.from(
        new Set(
          chapters.map((c) => c.volumeName?.trim() ?? '').filter((v) => v.length > 0),
        ),
      ),
    [chapters],
  );

  const filteredRailChapters = useMemo(() => {
    const q = chapterRailQuery.trim().toLowerCase();
    return chapters.filter((ch) => {
      if (chapterRailVolume !== 'ALL' && (ch.volumeName?.trim() ?? '') !== chapterRailVolume) {
        return false;
      }
      if (!q) return true;
      return `第${ch.chapterNo}章 ch.${ch.chapterNo} ${ch.title} ${ch.volumeName ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [chapters, chapterRailQuery, chapterRailVolume]);

  const visibleRailChapters = useMemo(
    () => filteredRailChapters.slice(0, chapterRailLimit),
    [filteredRailChapters, chapterRailLimit],
  );

  const hasResidualMemory =
    characters.length > 0 ||
    foreshadows.length > 0 ||
    storyLedger.chapterEvents.length > 0 ||
    storyLedger.worldRules.length > 0 ||
    storyLedger.inventory.length > 0 ||
    Boolean(storyLedger.styleSample.trim()) ||
    Boolean(project.premise.trim()) ||
    Boolean(project.goldenFinger.trim()) ||
    Boolean(project.fusionDna);

  const baseContinueContentRef = useRef<string>('');
  const chaptersRef = useRef<ChapterItem[]>(chapters);
  const charactersRef = useRef<CharacterCard[]>(characters);
  const foreshadowsRef = useRef<ForeshadowItem[]>(foreshadows);
  const activeChapterIdRef = useRef<string | null>(activeChapter?.id ?? null);
  const storyLedgerRef = useRef<StoryLedger>(storyLedger);
  const targetChapterWordsRef = useRef<number>(targetChapterWords);
  chaptersRef.current = chapters;
  charactersRef.current = characters;
  foreshadowsRef.current = foreshadows;
  activeChapterIdRef.current = activeChapter?.id ?? null;
  storyLedgerRef.current = storyLedger;
  targetChapterWordsRef.current = targetChapterWords;

  return {
    isMountedRef,
    generatingChapterIdRef,
    stopRequestedRef,
    userToggledLlmRef,
    projectIdRef,
    latestBpHeadRef,
    prevSyncedChapterRef,
    lastSentDraftRef,
    draftChapterId,
    setDraftChapterId,
    writingChapterId,
    setWritingChapterId,
    bibleTab,
    setBibleTab,
    showChapterRail,
    setShowChapterRail,
    showBibleRail,
    setShowBibleRail,
    chapterRailQuery,
    setChapterRailQuery,
    chapterRailVolume,
    setChapterRailVolume,
    chapterRailLimit,
    setChapterRailLimit,
    showOutlineCard,
    setShowOutlineCard,
    showFusionOptions,
    setShowFusionOptions,
    showAddCharForm,
    setShowAddCharForm,
    showAddFsForm,
    setShowAddFsForm,
    useLlm,
    setUseLlm,
    direction,
    setDirection,
    customContinuePrompt,
    setCustomContinuePrompt,
    injectFusionDna,
    setInjectFusionDna,
    targetChapterWords,
    setTargetChapterWords,
    selectedImportBpId,
    setSelectedImportBpId,
    showLaunchModal,
    setShowLaunchModal,
    launchModalInitialMode,
    setLaunchModalInitialMode,
    launchingBp,
    setLaunchingBp,
    generatingNextOutline,
    setGeneratingNextOutline,
    writerProgress,
    setWriterProgress,
    activeChapter,
    draftTitle,
    setDraftTitle,
    draftStatus,
    setDraftStatus,
    draftHook,
    setDraftHook,
    draftConflict,
    setDraftConflict,
    draftPayoff,
    setDraftPayoff,
    draftMeme,
    setDraftMeme,
    draftSceneBeats,
    setDraftSceneBeats,
    draftContent,
    setDraftContent,
    premiseDraft,
    setPremiseDraft,
    savingPremise,
    setSavingPremise,
    autoDiscoverCast,
    setAutoDiscoverCast,
    autoPlanBeats,
    setAutoPlanBeats,
    planningBeats,
    setPlanningBeats,
    reviewingChapter,
    setReviewingChapter,
    revisingChapter,
    setRevisingChapter,
    reviewReport,
    setReviewReport,
    extractingLedger,
    setExtractingLedger,
    savingLedger,
    setSavingLedger,
    ledgerDraft,
    setLedgerDraft,
    ledgerSaveTimerRef,
    editingCharId,
    setEditingCharId,
    editingCharName,
    setEditingCharName,
    newCharName,
    setNewCharName,
    newCharRole,
    setNewCharRole,
    newCharArchetype,
    setNewCharArchetype,
    newCharCatchphrase,
    setNewCharCatchphrase,
    newFsTitle,
    setNewFsTitle,
    newFsDetail,
    setNewFsDetail,
    savingChapter,
    setSavingChapter,
    generatingMode,
    setGeneratingMode,
    genElapsedSec,
    setGenElapsedSec,
    exportingType,
    setExportingType,
    genWarning,
    setGenWarning,
    confirmingResetMemory,
    setConfirmingResetMemory,
    resettingMemory,
    setResettingMemory,
    chapterVolumes,
    filteredRailChapters,
    visibleRailChapters,
    hasResidualMemory,
    baseContinueContentRef,
    chaptersRef,
    charactersRef,
    foreshadowsRef,
    activeChapterIdRef,
    storyLedgerRef,
    targetChapterWordsRef,
  };
}
