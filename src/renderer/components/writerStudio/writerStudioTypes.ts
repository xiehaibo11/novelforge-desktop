import type { RefObject, Dispatch, SetStateAction } from 'react';
import type { ChapterItem, ChapterStatus, ChapterSceneBeat, ChapterReviewReport, CharacterCard, CharacterRole, ContinuationDirection, DeconstructedBook, ForeshadowItem, FusionBlueprint, LaunchFromBlueprintRequest, NovelProject, SkillSettingsConfig, StoryLedger, WriterFusionDna, WriterProgressEvent } from '@shared/types';
import type { DesktopApi } from '@shared/ipc';
import type { BibleTab } from './constants';

export interface WriterStudioViewProps {
  api: DesktopApi;
  project: NovelProject;
  chapters: ChapterItem[];
  characters: CharacterCard[];
  foreshadows: ForeshadowItem[];
  storyLedger: StoryLedger;
  deconstructedBooks?: DeconstructedBook[];
  fusionHistory: FusionBlueprint[];
  hasLlmConfigured: boolean;
  resetVersion?: number;
  activeChapterId: string | null;
  preferredTargetWords?: number;
  autoWriteChapterId?: string | null;
  onAutoWriteConsumed?: () => void;
  onLaunchFromBlueprint?: (req: LaunchFromBlueprintRequest, autoStartWrite: boolean) => Promise<void>;
  onResetProjectMemory?: () => Promise<void>;
  onClearFusionHistory?: () => Promise<void>;
  onSelectChapterId: (id: string | null) => void;
  onProjectUpdated?: (updated: NovelProject) => void;
  onChaptersSaved: (chapters: ChapterItem[]) => void;
  onCharactersSaved: (characters: CharacterCard[]) => void;
  onForeshadowsSaved: (foreshadows: ForeshadowItem[]) => void;
  onStoryLedgerSaved: (ledger: StoryLedger) => void;
  onSendChapterToDeAi: (chapter: ChapterItem) => void;
  onJumpToVideoDrama?: (chapterId: string) => void;
  onJumpToPublish?: () => void;
  /** 打开发布中心里内嵌的官方作家后台（签约体检后去申请签约） */
  onOpenCreatorPortal?: () => void;
  skillSettings?: SkillSettingsConfig;
  onJumpToSkillSettings?: () => void;
  onGeneratingStateChange?: (info: { active: boolean; label: string } | null) => void;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export interface WriterStudioBaseState {
  readonly isMountedRef: RefObject<boolean>;
  readonly generatingChapterIdRef: RefObject<string | null>;
  /** 作者点了「停止」：连续写作的每一步开始前都要看它 */
  readonly stopRequestedRef: RefObject<boolean>;
  readonly userToggledLlmRef: RefObject<boolean>;
  readonly projectIdRef: RefObject<string>;
  readonly latestBpHeadRef: RefObject<string>;
  readonly prevSyncedChapterRef: RefObject<ChapterItem | null>;
  /** 编辑器最近一次送去保存的内容：存好后原样传回来的不算新内容，不能盖掉保存期间又打的字 */
  readonly lastSentDraftRef: RefObject<ChapterItem | null>;
  /** 编辑器里的草稿属于哪一章；切章后的头一轮渲染里它还是上一章 */
  readonly draftChapterId: string | null;
  readonly setDraftChapterId: Dispatch<SetStateAction<string | null>>;
  /** AI 正在写（或写完正在记账）的章，不一定是正在看的章 */
  readonly writingChapterId: string | null;
  readonly setWritingChapterId: Dispatch<SetStateAction<string | null>>;
  readonly bibleTab: BibleTab;
  readonly setBibleTab: Dispatch<SetStateAction<BibleTab>>;
  readonly showChapterRail: boolean;
  readonly setShowChapterRail: Dispatch<SetStateAction<boolean>>;
  readonly showBibleRail: boolean;
  readonly setShowBibleRail: Dispatch<SetStateAction<boolean>>;
  readonly chapterRailQuery: string;
  readonly setChapterRailQuery: Dispatch<SetStateAction<string>>;
  readonly chapterRailVolume: string;
  readonly setChapterRailVolume: Dispatch<SetStateAction<string>>;
  readonly chapterRailLimit: number;
  readonly setChapterRailLimit: Dispatch<SetStateAction<number>>;
  readonly showOutlineCard: boolean;
  readonly setShowOutlineCard: Dispatch<SetStateAction<boolean>>;
  readonly showFusionOptions: boolean;
  readonly setShowFusionOptions: Dispatch<SetStateAction<boolean>>;
  readonly showAddCharForm: boolean;
  readonly setShowAddCharForm: Dispatch<SetStateAction<boolean>>;
  readonly showAddFsForm: boolean;
  readonly setShowAddFsForm: Dispatch<SetStateAction<boolean>>;
  readonly useLlm: boolean;
  readonly setUseLlm: Dispatch<SetStateAction<boolean>>;
  readonly direction: ContinuationDirection;
  readonly setDirection: Dispatch<SetStateAction<ContinuationDirection>>;
  readonly customContinuePrompt: string;
  readonly setCustomContinuePrompt: Dispatch<SetStateAction<string>>;
  readonly injectFusionDna: boolean;
  readonly setInjectFusionDna: Dispatch<SetStateAction<boolean>>;
  readonly targetChapterWords: number;
  readonly setTargetChapterWords: Dispatch<SetStateAction<number>>;
  readonly selectedImportBpId: string;
  readonly setSelectedImportBpId: Dispatch<SetStateAction<string>>;
  readonly showLaunchModal: boolean;
  readonly setShowLaunchModal: Dispatch<SetStateAction<boolean>>;
  readonly launchModalInitialMode: 'new-project' | 'apply-current';
  readonly setLaunchModalInitialMode: Dispatch<SetStateAction<'new-project' | 'apply-current'>>;
  readonly launchingBp: boolean;
  readonly setLaunchingBp: Dispatch<SetStateAction<boolean>>;
  readonly generatingNextOutline: boolean;
  readonly setGeneratingNextOutline: Dispatch<SetStateAction<boolean>>;
  readonly writerProgress: WriterProgressEvent | null;
  readonly setWriterProgress: Dispatch<SetStateAction<WriterProgressEvent | null>>;
  readonly activeChapter: ChapterItem | null;
  readonly draftTitle: string;
  readonly setDraftTitle: Dispatch<SetStateAction<string>>;
  readonly draftStatus: ChapterStatus;
  readonly setDraftStatus: Dispatch<SetStateAction<ChapterStatus>>;
  readonly draftHook: string;
  readonly setDraftHook: Dispatch<SetStateAction<string>>;
  readonly draftConflict: string;
  readonly setDraftConflict: Dispatch<SetStateAction<string>>;
  readonly draftPayoff: string;
  readonly setDraftPayoff: Dispatch<SetStateAction<string>>;
  readonly draftMeme: string;
  readonly setDraftMeme: Dispatch<SetStateAction<string>>;
  readonly draftSceneBeats: ChapterSceneBeat[];
  readonly setDraftSceneBeats: Dispatch<SetStateAction<ChapterSceneBeat[]>>;
  readonly draftContent: string;
  readonly setDraftContent: Dispatch<SetStateAction<string>>;
  readonly premiseDraft: string;
  readonly setPremiseDraft: Dispatch<SetStateAction<string>>;
  readonly savingPremise: boolean;
  readonly setSavingPremise: Dispatch<SetStateAction<boolean>>;
  readonly autoDiscoverCast: boolean;
  readonly setAutoDiscoverCast: Dispatch<SetStateAction<boolean>>;
  readonly autoPlanBeats: boolean;
  readonly setAutoPlanBeats: Dispatch<SetStateAction<boolean>>;
  readonly planningBeats: boolean;
  readonly setPlanningBeats: Dispatch<SetStateAction<boolean>>;
  readonly reviewingChapter: boolean;
  readonly setReviewingChapter: Dispatch<SetStateAction<boolean>>;
  readonly revisingChapter: boolean;
  readonly setRevisingChapter: Dispatch<SetStateAction<boolean>>;
  readonly reviewReport: ChapterReviewReport | null;
  readonly setReviewReport: Dispatch<SetStateAction<ChapterReviewReport | null>>;
  readonly extractingLedger: boolean;
  readonly setExtractingLedger: Dispatch<SetStateAction<boolean>>;
  readonly savingLedger: boolean;
  readonly setSavingLedger: Dispatch<SetStateAction<boolean>>;
  readonly ledgerDraft: StoryLedger;
  readonly setLedgerDraft: Dispatch<SetStateAction<StoryLedger>>;
  readonly ledgerSaveTimerRef: RefObject<number | null>;
  readonly editingCharId: string | null;
  readonly setEditingCharId: Dispatch<SetStateAction<string | null>>;
  readonly editingCharName: string;
  readonly setEditingCharName: Dispatch<SetStateAction<string>>;
  readonly newCharName: string;
  readonly setNewCharName: Dispatch<SetStateAction<string>>;
  readonly newCharRole: CharacterRole;
  readonly setNewCharRole: Dispatch<SetStateAction<CharacterRole>>;
  readonly newCharArchetype: string;
  readonly setNewCharArchetype: Dispatch<SetStateAction<string>>;
  readonly newCharCatchphrase: string;
  readonly setNewCharCatchphrase: Dispatch<SetStateAction<string>>;
  readonly newFsTitle: string;
  readonly setNewFsTitle: Dispatch<SetStateAction<string>>;
  readonly newFsDetail: string;
  readonly setNewFsDetail: Dispatch<SetStateAction<string>>;
  readonly savingChapter: boolean;
  readonly setSavingChapter: Dispatch<SetStateAction<boolean>>;
  readonly generatingMode: 'expand' | 'fill' | 'continue' | null;
  readonly setGeneratingMode: Dispatch<SetStateAction<'expand' | 'fill' | 'continue' | null>>;
  readonly genElapsedSec: number;
  readonly setGenElapsedSec: Dispatch<SetStateAction<number>>;
  readonly exportingType: 'txt' | 'md' | null;
  readonly setExportingType: Dispatch<SetStateAction<'txt' | 'md' | null>>;
  readonly genWarning: string | null;
  readonly setGenWarning: Dispatch<SetStateAction<string | null>>;
  readonly confirmingResetMemory: boolean;
  readonly setConfirmingResetMemory: Dispatch<SetStateAction<boolean>>;
  readonly resettingMemory: boolean;
  readonly setResettingMemory: Dispatch<SetStateAction<boolean>>;
  readonly chapterVolumes: string[];
  readonly filteredRailChapters: ChapterItem[];
  readonly visibleRailChapters: ChapterItem[];
  readonly hasResidualMemory: boolean;
  readonly baseContinueContentRef: RefObject<string>;
  readonly chaptersRef: RefObject<ChapterItem[]>;
  readonly charactersRef: RefObject<CharacterCard[]>;
  readonly foreshadowsRef: RefObject<ForeshadowItem[]>;
  readonly activeChapterIdRef: RefObject<string | null>;
  readonly storyLedgerRef: RefObject<StoryLedger>;
  readonly targetChapterWordsRef: RefObject<number>;
}

export interface WriterStudioFusionState {
  readonly activeFusionDna: WriterFusionDna | undefined;
  readonly dynamicFusionChips: ReadonlyArray<{ readonly label: string; readonly instruction: string }>;
}

export interface WriterStudioDerivedState {
  readonly isDirty: boolean;
  readonly totalBookWords: number;
  readonly currentChapterWords: number;
  readonly targetPct: number;
  readonly chapterGoalReached: boolean;
  readonly chapterBloated: boolean;
  readonly remainingWordsToTarget: number;
  readonly openForeshadowCount: number;
  readonly selectedImportBlueprint: FusionBlueprint | null;
  readonly previousChapter: ChapterItem | null;
  readonly nextChapter: ChapterItem | null;
}

export interface ChapterListActions {
  readonly buildUpdatedActiveChapter: () => ChapterItem | null;
  /** 保存按先后排队；传函数时拿到的是轮到它时的最新列表，后台写作和作者同时保存不会互相覆盖 */
  readonly persistChapterList: (next: ChapterItem[] | ((latest: ChapterItem[]) => ChapterItem[]), successMsg?: string, targetProjectId?: string) => Promise<boolean>;
  readonly handleSaveCurrentChapter: () => Promise<void>;
  readonly handleSwitchChapter: (targetId: string) => Promise<void>;
  readonly handleDismissFactDoubts: () => Promise<void>;
  readonly handleAddChapter: () => Promise<void>;
  readonly handleDeleteChapter: (chapterIds: readonly string[]) => Promise<void>;
  readonly handleImportFromBlueprint: () => Promise<void>;
  readonly handleExportBook: (ext: 'txt' | 'md') => Promise<void>;
  readonly handleSendToDeAi: () => Promise<void>;
}

export interface LedgerActions {
  readonly handleLedgerDraftChange: (next: StoryLedger) => void;
  readonly autoSyncCastAndLedger: (savedChapter: ChapterItem, originProjectId: string) => Promise<void>;
  readonly handleExtractLedger: (chapter?: ChapterItem) => Promise<boolean>;
}

export interface QualityActions {
  readonly handlePlanSceneBeats: () => Promise<void>;
  readonly handleReviewChapter: () => Promise<void>;
  readonly handleReviseByReview: () => Promise<void>;
}

export type GenerateArgs = [action: 'expand' | 'fill' | 'continue', chapterOverride?: ChapterItem, targetWordsOverride?: number, ledgerOverride?: StoryLedger, requireLlm?: boolean];

export interface ChapterGenerateAction {
  /** 写一章；整章由大模型完整写完并保存成功时返回这一章的 id，否则返回 null */
  readonly generateChapter: (...args: GenerateArgs) => Promise<string | null>;
}

export interface ContinuousWritingActions {
  readonly handleGenerate: (...args: GenerateArgs) => Promise<void>;
  readonly handleWriteNextChapter: () => Promise<void>;
  /** 正在写正文，或正在记账、切章准备写下一章 */
  readonly isWriting: boolean;
  readonly handleStopWriting: () => Promise<void>;
  /** 写完自动下一章 */
  readonly autoNextChapter: boolean;
  readonly handleToggleAutoNext: (on: boolean) => void;
}

export interface ProjectActions {
  readonly savingWriterSkills: boolean;
  readonly handleSaveWriterSkills: (nextIds: string[] | undefined, doneMessage: string) => Promise<void>;
  readonly handleOpenExternalUrl: (url: string) => void;
  readonly handleTriggerResetMemory: (forceDirect?: boolean) => Promise<void>;
  readonly handleGenerateNextOutline: () => Promise<void>;
  readonly handleConfirmBlueprintLaunch: (req: LaunchFromBlueprintRequest, autoStartWrite: boolean) => Promise<void>;
}

export interface BibleActions {
  readonly handleAddCharacter: () => Promise<void>;
  readonly handleSaveOpeningPremise: () => Promise<void>;
  readonly handleRenameCharacter: (id: string) => Promise<void>;
  readonly handleDeleteCharacter: (id: string) => Promise<void>;
  readonly handleAddForeshadow: () => Promise<void>;
  readonly handleToggleForeshadowStatus: (item: ForeshadowItem) => Promise<void>;
  readonly handleDeleteForeshadow: (id: string) => Promise<void>;
}

export type WriterFusionInput = Pick<WriterStudioViewProps, 'project' | 'foreshadows' | 'fusionHistory'> & {
  readonly deconstructedBooks: DeconstructedBook[];
};
export type WriterStudioShared = WriterStudioViewProps & WriterStudioBaseState & WriterStudioFusionState & WriterStudioDerivedState;
export type WriterStudioAll = WriterStudioShared & ChapterListActions & LedgerActions & QualityActions & ContinuousWritingActions & ProjectActions & BibleActions;

