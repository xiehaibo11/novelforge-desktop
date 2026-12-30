// 写作工作室契约：章节、故事账本、人物卡、伏笔、生成与审阅。
import type { ContinuationDirection, NovelProject, WriterFusionDna } from './project';

export type ChapterStatus = 'outline' | 'draft' | 'polished';
export type ChapterPublishStatus = 'unpublished' | 'scheduled' | 'published' | 'failed';

export interface ChapterSceneBeat {
  actNo: number;
  location: string;
  charactersPresent: string[];
  startState: string;
  endState: string;
  sensoryAnchors: string[];
  goal: string;
}

export interface ChapterItem {
  id: string;
  chapterNo: number;
  title: string;
  volumeName?: string;
  outlineHook: string;
  outlineConflict: string;
  outlinePayoff: string;
  memeLine: string;
  sceneBeats?: ChapterSceneBeat[];
  /** AI 为这一章挑的写作技能 ID；作者手动选过技能时不用 */
  skillIds?: string[];
  chapterSummary?: string;
  content: string;
  authorNote?: string;
  status: ChapterStatus;
  publishStatus?: ChapterPublishStatus;
  /** 上次没发成功的原因；状态不再是 failed 就跟着清掉 */
  publishError?: string;
  scheduledAt?: string;
  publishedAt?: string;
  publishedPlatforms?: string[];
  aiScore?: number;
  /** 核对时发现前后对不上、但要作者自己定的地方 */
  factDoubts?: FactDoubt[];
  /** 一键精修前的正文，随时能换回来 */
  otherVersion?: ChapterOtherVersion;
  updatedAt: string;
}

export interface FactDoubt {
  /** 正文里的原句 */
  quote: string;
  why: string;
}

/** 精修时留的底稿。换回原文后，这里反过来存精修版，两版可以来回换 */
export interface ChapterOtherVersion {
  content: string;
  aiScore?: number;
  /** 正文现在是精修版时，记精修完成的时间；和 updatedAt 相同就说明之后没再改过 */
  polishedAt?: string;
}

export interface StoryLedgerEvent {
  chapterNo: number;
  title: string;
  summary: string;
  location: string;
  keyChanges: string[];
}

export interface StoryLedger {
  currentTimeLocation: string;
  protagonistState: string;
  inventory: string[];
  worldRules: string[];
  styleSample: string;
  chapterEvents: StoryLedgerEvent[];
  updatedAt: string;
}

export type CharacterRole = 'protagonist' | 'antagonist' | 'ally' | 'mentor' | 'other';

export interface CharacterCard {
  id: string;
  name: string;
  role: CharacterRole;
  archetype: string;
  traits: string[];
  catchphrase: string;
  currentState: string;
  notes: string;
}

export type ForeshadowStatus = 'open' | 'resolved';

export interface ForeshadowItem {
  id: string;
  title: string;
  detail: string;
  plantedChapter: number;
  resolvedChapter?: number;
  status: ForeshadowStatus;
}

/** 写作类请求携带的项目上下文 */
export type WriterProjectContext = Pick<
  NovelProject,
  'title' | 'premise' | 'goldenFinger' | 'styles' | 'writerSkillIds'
>;

export interface ChapterGenerateRequest {
  /** 可选：发起写作任务时的所属项目 ID，主进程兜底落盘时按该 ID 写入防止切项目串写 */
  projectId?: string;
  mode: 'expand' | 'continue';
  direction?: ContinuationDirection;
  customInstruction?: string;
  fusionDna?: WriterFusionDna;
  chapter: ChapterItem;
  project: WriterProjectContext;
  characters: CharacterCard[];
  openForeshadows: ForeshadowItem[];
  storyLedger?: StoryLedger;
  sceneBeats?: ChapterSceneBeat[];
  styleSample?: string;
  autoPlanBeats?: boolean;
  previousChapterSummary?: string;
  /** 下一章已定的标题与细纲，让章末悬念能对上 */
  nextChapterOutline?: string;
  /** 最近章节写滥的说法和收尾方式，本章要避开 */
  avoidRepeatNote?: string;
  targetWords?: number;
  useLlm: boolean;
  /** 自动写下一章时为 true：大模型一个字都没写出来就报错，不拿本地模板顶替 */
  requireLlm?: boolean;
}

export interface ChapterGenerateResponse {
  text: string;
  modeUsed: 'local' | 'llm';
  addedChars: number;
  segmentsGenerated?: number;
  generatedSceneBeats?: ChapterSceneBeat[];
  /** AI 新挑的本章技能 ID */
  skillIds?: string[];
  /** 写完核对前文时改正的地方，如「松风上房 → 鹤鸣上房」 */
  factFixes?: string[];
  /** 对不上、但没敢自动改的地方，留给作者看 */
  factDoubts?: FactDoubt[];
  /** 核对前文没查成（超时、额度用完等），正文是原稿 */
  factCheckFailed?: boolean;
  warning?: string;
}

export interface PlanSceneBeatsRequest {
  readonly chapter: ChapterItem;
  readonly project: WriterProjectContext;
  readonly characters: readonly CharacterCard[];
  readonly openForeshadows: readonly ForeshadowItem[];
  readonly storyLedger?: StoryLedger;
  readonly previousChapterSummary?: string;
  readonly nextChapterOutline?: string;
  readonly avoidRepeatNote?: string;
  readonly useLlm: boolean;
}

export interface PlanSceneBeatsResponse {
  readonly sceneBeats: ChapterSceneBeat[];
  /** AI 顺带为本章挑的写作技能 ID */
  readonly skillIds?: string[];
  readonly modeUsed: 'local' | 'llm';
  readonly warning?: string;
}

export type ChapterReviewCategory = 'drift' | 'canon' | 'detail' | 'character' | 'pacing';
export type ChapterReviewSeverity = 'high' | 'medium' | 'low';

export interface ChapterReviewIssue {
  readonly category: ChapterReviewCategory;
  readonly severity: ChapterReviewSeverity;
  readonly excerpt: string;
  readonly problem: string;
  readonly fixSuggestion: string;
}

export interface ChapterReviewRequest {
  readonly chapter: ChapterItem;
  readonly project: WriterProjectContext;
  readonly characters: readonly CharacterCard[];
  readonly openForeshadows: readonly ForeshadowItem[];
  readonly storyLedger?: StoryLedger;
  readonly targetWords?: number;
  readonly useLlm: boolean;
}

export interface ChapterReviewReport {
  readonly overallScore: number;
  readonly titleAlignmentScore: number;
  readonly detailRichnessScore: number;
  readonly consistencyScore: number;
  readonly verdict: string;
  readonly issues: readonly ChapterReviewIssue[];
  readonly modeUsed: 'local' | 'llm';
  readonly reviewedAt: string;
  readonly warning?: string;
}

export interface ChapterReviseRequest {
  readonly chapter: ChapterItem;
  readonly project: WriterProjectContext;
  readonly characters: readonly CharacterCard[];
  readonly openForeshadows: readonly ForeshadowItem[];
  readonly storyLedger?: StoryLedger;
  readonly issues: readonly ChapterReviewIssue[];
  readonly targetWords?: number;
  readonly useLlm: boolean;
}

export interface ChapterReviseResponse {
  readonly revisedContent: string;
  readonly fixedSummary: string;
  readonly modeUsed: 'local' | 'llm';
  readonly warning?: string;
}

export interface ExtractLedgerRequest {
  readonly chapter: ChapterItem;
  readonly project: WriterProjectContext;
  readonly characters: readonly CharacterCard[];
  readonly openForeshadows: readonly ForeshadowItem[];
  readonly currentLedger: StoryLedger;
  readonly useLlm: boolean;
}

export interface ExtractLedgerResponse {
  readonly updatedLedger: StoryLedger;
  readonly chapterSummary: string;
  readonly newCharacters: readonly CharacterCard[];
  readonly characterStateUpdates: ReadonlyArray<{ readonly name: string; readonly currentState: string }>;
  readonly resolvedForeshadowIds: readonly string[];
  readonly newForeshadows: readonly ForeshadowItem[];
  readonly modeUsed: 'local' | 'llm';
  readonly warning?: string;
}

export interface WriterProgressEvent {
  readonly projectId?: string;
  readonly chapterId: string;
  readonly mode: 'expand' | 'continue';
  readonly stageIndex: number;
  readonly totalStages: number;
  readonly stageTitle: string;
  readonly accumulatedChars: number;
  readonly targetWords: number;
  readonly partialText: string;
}

export interface LaunchFromBlueprintRequest {
  readonly blueprintId: string;
  readonly mode: 'new-project' | 'apply-current';
  readonly chapterMergeMode?: 'replace' | 'append';
  readonly chosenTitle?: string;
  readonly targetChapterWords?: number;
  readonly startChapterNo?: number;
}

export interface NextChapterOutlineRequest {
  readonly nextChapterNo: number;
  readonly project: WriterProjectContext;
  readonly recentChapters: ReadonlyArray<
    Pick<
      ChapterItem,
      'chapterNo' | 'title' | 'outlineHook' | 'outlineConflict' | 'outlinePayoff' | 'content'
    >
  >;
  readonly characters: readonly CharacterCard[];
  readonly openForeshadows: readonly ForeshadowItem[];
  readonly storyLedger?: StoryLedger;
  /** 作者已经自己填了的细纲，规划时必须围绕它来 */
  readonly draftOutline?: DraftOutline;
  readonly useLlm: boolean;
}

export type DraftOutline = Pick<ChapterItem, 'outlineHook' | 'outlineConflict' | 'outlinePayoff'>;

export interface NextChapterOutlineResponse {
  readonly chapter: ChapterItem;
  readonly modeUsed: 'local' | 'llm';
  readonly warning?: string;
}
