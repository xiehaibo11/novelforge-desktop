export interface AppError {
  code: string;
  message: string;
  details?: string;
}

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: AppError };

export type TargetPlatform = 'fanqie' | 'qidian' | 'feilu' | 'custom';

export interface NovelProject {
  id: string;
  title: string;
  subtitle: string;
  premise: string;
  styles: string[];
  targetPlatform: TargetPlatform;
  goldenFinger: string;
  draftText: string;
  updatedAt: string;
}

export interface ProjectSummary {
  id: string;
  title: string;
  subtitle: string;
  targetPlatform: TargetPlatform;
  chapterCount: number;
  totalWordCount: number;
  updatedAt: string;
}

export interface CreateProjectRequest {
  title: string;
  subtitle?: string;
  premise?: string;
  goldenFinger?: string;
  styles?: string[];
  targetPlatform?: TargetPlatform;
}

export type ChapterStatus = 'outline' | 'draft' | 'polished';

export interface ChapterItem {
  id: string;
  chapterNo: number;
  title: string;
  outlineHook: string;
  outlineConflict: string;
  outlinePayoff: string;
  memeLine: string;
  content: string;
  status: ChapterStatus;
  aiScore?: number;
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

export type ContinuationDirection = 'conflict' | 'comedy' | 'cliffhanger' | 'twist';

export interface ChapterGenerateRequest {
  mode: 'expand' | 'continue';
  direction?: ContinuationDirection;
  chapter: ChapterItem;
  project: Pick<NovelProject, 'title' | 'premise' | 'goldenFinger' | 'styles'>;
  characters: CharacterCard[];
  openForeshadows: ForeshadowItem[];
  targetWords?: number;
  useLlm: boolean;
}

export interface ChapterGenerateResponse {
  text: string;
  modeUsed: 'local' | 'llm';
  addedChars: number;
  warning?: string;
}

export interface ChapterAiSummary {
  chapterId: string;
  chapterNo: number;
  title: string;
  charCount: number;
  overallScore: number;
  riskLevel: RiskLevel;
  topFlag: string;
}

export type TitleCheckSourceId = 'fanqie' | 'zongheng' | 'baike' | 'web-index' | 'local';
export type TitleUniquenessStatus = 'unique' | 'similar' | 'duplicate' | 'offline-unchecked';

export interface TitleConflictMatch {
  readonly source: TitleCheckSourceId;
  readonly sourceLabel: string;
  readonly matchedTitle: string;
  readonly author?: string;
  readonly category?: string;
  readonly similarity: number;
  readonly matchType: 'exact' | 'similar';
}

export interface TitleSourceCheckDetail {
  readonly source: TitleCheckSourceId;
  readonly label: string;
  readonly ok: boolean;
  readonly hitCount: number;
  readonly error?: string;
}

export interface TitleUniquenessReport {
  readonly title: string;
  readonly normalizedTitle: string;
  readonly status: TitleUniquenessStatus;
  readonly maxSimilarity: number;
  readonly exactMatches: readonly TitleConflictMatch[];
  readonly similarMatches: readonly TitleConflictMatch[];
  readonly checkedSources: readonly TitleSourceCheckDetail[];
  readonly checkedAt: string;
  readonly summary: string;
}

export interface TitleIdea {
  id: string;
  title: string;
  angle: string;
  hookScore: number;
  reason: string;
  uniqueness?: TitleUniquenessReport;
}

export interface TitleReplaceRequest {
  readonly conflictTitle: string;
  readonly sourceIds?: readonly string[];
  readonly premise?: string;
  readonly styles?: readonly string[];
  readonly avoidTitles?: readonly string[];
  readonly blueprintId?: string;
  readonly titleIdeaId?: string;
}

export interface TitleReplaceResponse {
  readonly idea: TitleIdea;
  readonly report: TitleUniquenessReport;
}

export interface TitleGenerateRequest {
  premise: string;
  styles: string[];
  keywords: string[];
  count?: number;
  useLlm?: boolean;
}

export type FanqieChannel = 'male' | 'female' | 'featured';
export type FanqieRankType = 'read' | 'new' | 'hot' | 'complete' | 'rising' | 'curated';
export type FanqieApiMode = 'ranking' | 'category' | 'search';
export type BookDataSource = 'live-api' | 'cached' | 'offline-snapshot' | 'local-import';

export interface FanqieCategoryItem {
  readonly id: string;
  readonly name: string;
  readonly channel: 'male' | 'female';
  readonly desc: string;
}

export interface FanqieTrendStat {
  readonly name: string;
  readonly count: number;
}

export interface FanqieBook {
  bookId: string;
  title: string;
  author: string;
  category: string;
  tags: string[];
  abstract: string;
  score: number;
  readCountText: string;
  wordCountText: string;
  status: '连载中' | '已完结';
  rankPosition: number;
  channel: FanqieChannel;
  rankType: FanqieRankType;
  source: BookDataSource;
  sampleText?: string;
  coverUrl?: string;
  sourceLabel?: string;
  matchedSources?: string[];
  addBookshelfCount?: number;
  hotValue?: number;
}

export interface FanqieFetchRequest {
  channel: FanqieChannel;
  rankType: FanqieRankType;
  limit?: number;
  offset?: number;
  pages?: number;
  mode?: FanqieApiMode;
  categoryId?: string;
  keyword?: string;
  forceRefresh?: boolean;
}

export interface FanqieFetchResponse {
  books: FanqieBook[];
  fetchedAt: string;
  source: 'live-api' | 'cached' | 'offline-snapshot';
  apiEndpoint: string;
  mode?: FanqieApiMode;
  hasMore?: boolean;
  nextOffset?: number;
  categoryStats?: FanqieTrendStat[];
  tagStats?: FanqieTrendStat[];
  warning?: string;
}

export interface FanqieBatchRequest {
  channels: FanqieChannel[];
  rankTypes: FanqieRankType[];
  categoryIds: string[];
  pagesPerSource?: number;
  limitPerPage?: number;
  keyword?: string;
  forceRefresh?: boolean;
}

export interface FanqieBatchSourceReport {
  id: string;
  label: string;
  apiType: 'ranking' | 'category';
  endpoint: string;
  status: 'live-api' | 'cached' | 'offline-snapshot' | 'failed';
  count: number;
  error?: string;
}

export interface FanqieBatchResponse {
  books: FanqieBook[];
  rawTotalCount: number;
  uniqueCount: number;
  sourceReports: FanqieBatchSourceReport[];
  categoryStats: FanqieTrendStat[];
  tagStats: FanqieTrendStat[];
  fetchedAt: string;
  durationMs: number;
  warning?: string;
}

export interface FanqieChapterMeta {
  readonly itemId: string;
  readonly order: number;
  readonly title: string;
  readonly volumeName: string;
  readonly publishedAt?: string;
  readonly isFreeWebPreview: boolean;
  readonly needPay: boolean;
  readonly readerUrl: string;
}

export interface FanqieBookDirectoryResponse {
  readonly bookId: string;
  readonly bookUrl: string;
  readonly volumes: readonly string[];
  readonly chapters: readonly FanqieChapterMeta[];
  readonly totalChapters: number;
  readonly freePreviewCount: number;
  readonly latestChapterTitle?: string;
  readonly latestUpdatedAt?: string;
  readonly source: 'live-api' | 'cached' | 'offline-snapshot';
  readonly fetchedAt: string;
  readonly warning?: string;
}

export interface FanqieAuthSessionStatus {
  readonly loggedIn: boolean;
  readonly cookieCount: number;
  readonly checkedAt: string;
  readonly note: string;
}

export type FusionMatchKind = 'same-genre' | 'tag-synergy' | 'cross-genre';

export interface FusionRecommendationItem {
  readonly book: FanqieBook;
  readonly matchScore: number;
  readonly matchKind: FusionMatchKind;
  readonly matchLabel: string;
  readonly reason: string;
  readonly sharedTraits: readonly string[];
  readonly alreadyDeconstructed: boolean;
}

export interface FusionRecommendRequest {
  readonly seedBook: Pick<
    FanqieBook,
    'bookId' | 'title' | 'author' | 'category' | 'tags' | 'abstract'
  > & { readonly channel?: FanqieChannel };
  readonly candidatePool?: readonly FanqieBook[];
  readonly limit?: number;
}

export interface FusionRecommendResponse {
  readonly seedTitle: string;
  readonly extractedKeywords: readonly string[];
  readonly matchedCategoryNames: readonly string[];
  readonly recommendations: readonly FusionRecommendationItem[];
  readonly source: 'live-api' | 'cached' | 'offline-snapshot';
  readonly fetchedAt: string;
  readonly warning?: string;
}

export interface ReaderBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface OpenReaderRequest {
  readonly url: string;
  readonly bounds: ReaderBounds;
}

export interface DeconstructRequest {
  book: Pick<FanqieBook, 'bookId' | 'title' | 'author' | 'category' | 'tags' | 'abstract' | 'sampleText'>;
  useLlm?: boolean;
}

export interface DeconstructedBook {
  id: string;
  bookId: string;
  title: string;
  author: string;
  category: string;
  coreHook: string;
  goldenFingerPattern: string;
  pacingBeats: string[];
  comedyAndMemeTechniques: string[];
  protagonistArchetype: string;
  dialogueRatio: number;
  conflictDensity: number;
  tags: string[];
  mode: 'local' | 'llm';
  analyzedAt: string;
}

export interface FusionWeights {
  worldBuilding: number;
  goldenFinger: number;
  pacingAndCoolPoints: number;
  comedyAndMemes: number;
}

export type FusionGenreFocus =
  | 'auto'
  | 'free-mix'
  | 'urban'
  | 'xuanhuan'
  | 'suspense'
  | 'scifi'
  | 'history'
  | 'romance'
  | 'coder-isekai';

export interface FusionElementMapping {
  worldSourceId?: string;
  goldenFingerSourceId?: string;
  pacingSourceId?: string;
  comedySourceId?: string;
}

export interface FusionMatrixRow {
  dimension: string;
  sourceTitle: string;
  extractedTrait: string;
  weight: number;
}

export interface FusionRequest {
  sourceIds: string[];
  projectTitle: string;
  premise: string;
  styles: string[];
  weights: FusionWeights;
  useLlm: boolean;
  genreFocus?: FusionGenreFocus;
  chapterCount?: number;
  elementMapping?: FusionElementMapping;
  /** true 时完全依据已勾选拆书内容与自由风格生成，不带入旧项目默认设定 */
  sourceDrivenOnly?: boolean;
}

export interface ChapterBeat {
  chapterNo: number;
  title: string;
  hook: string;
  conflict: string;
  payoff: string;
  memeLine: string;
}

export interface FusionBlueprint {
  id: string;
  createdAt: string;
  mode: 'local' | 'llm';
  genreApplied?: FusionGenreFocus;
  sourceBookTitles: string[];
  fusionMatrix?: FusionMatrixRow[];
  recommendedTitles: TitleIdea[];
  logline: string;
  worldRule: string;
  goldenFinger: string;
  protagonistCard: string;
  dialogueStyleGuide: string[];
  goldenThreeChapters: ChapterBeat[];
  openingSample: string;
  warning?: string;
}

export type RiskLevel = 'low' | 'medium' | 'high';

export interface AiSentenceIssue {
  index: number;
  text: string;
  riskScore: number;
  level: RiskLevel;
  reasons: string[];
  matchedCliches: string[];
  suggestion: string;
}

export interface AiMetricsBreakdown {
  burstinessScore: number;
  clicheDensity: number;
  preachyScore: number;
  dialogueRatio: number;
  actionWeaveScore: number;
  colloquialScore: number;
}

export interface AiDetectionReport {
  overallScore: number;
  riskLevel: RiskLevel;
  charCount: number;
  sentenceCount: number;
  metrics: AiMetricsBreakdown;
  topFlags: string[];
  sentences: AiSentenceIssue[];
  repetitionScore?: number;
  customClicheHits?: string[];
  analyzedAt: string;
}

export type DeAiIntensity = 'light' | 'medium' | 'hardcore';
export type DeAiGenreProfile =
  | 'general'
  | 'comedy'
  | 'xuanhuan'
  | 'urban'
  | 'suspense'
  | 'romance';

export interface DeAiOptions {
  mode: 'local' | 'llm';
  intensity: DeAiIntensity;
  preserveDialogue: boolean;
  injectCoderMemes: boolean;
  styleTags: string[];
  genreProfile?: DeAiGenreProfile;
  customCliches?: string[];
  chunkLongText?: boolean;
}

export interface DeAiDiffLine {
  type: 'same' | 'removed' | 'added';
  text: string;
}

export interface DeAiResult {
  originalText: string;
  rewrittenText: string;
  beforeReport: AiDetectionReport;
  afterReport: AiDetectionReport;
  scoreDelta: number;
  wordCountDeltaPct?: number;
  chunksProcessed?: number;
  appliedRules: string[];
  diff: DeAiDiffLine[];
  modeUsed: 'local' | 'llm';
  warning?: string;
}

export type LlmProviderPreset =
  | 'openai-oauth'
  | 'claude-code'
  | 'gemini'
  | 'anthropic'
  | 'openai'
  | 'deepseek'
  | 'siliconflow'
  | 'ollama'
  | 'custom';

export type CliAuthProvider = 'openai-oauth' | 'claude-code';

export interface CliProviderAuthStatus {
  readonly provider: CliAuthProvider;
  readonly installed: boolean;
  readonly loggedIn: boolean;
  readonly binaryPath?: string;
  readonly version?: string;
  readonly accountLabel?: string;
  readonly subscriptionType?: string;
  readonly summary: string;
  readonly checkedAt: string;
}

export interface LlmConfig {
  providerPreset: LlmProviderPreset;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  timeoutMs: number;
}

export interface FanqieApiConfig {
  rankingApiTemplate: string;
  categoryApiTemplate?: string;
  searchApiTemplate?: string;
  timeoutMs: number;
  minIntervalMs: number;
  enableOfflineFallback: boolean;
}

export type AppThemeId =
  | 'daylight'
  | 'warm-paper'
  | 'mint-eye'
  | 'sakura-rose'
  | 'twilight'
  | 'obsidian';

export type AccentColorId =
  | 'theme-default'
  | 'orange'
  | 'sky'
  | 'emerald'
  | 'rose'
  | 'violet'
  | 'amber';

export interface AppearanceConfig {
  theme: AppThemeId;
  accent: AccentColorId;
}

export interface AppSettings {
  llm: LlmConfig;
  fanqie: FanqieApiConfig;
  appearance?: AppearanceConfig;
}

export interface WorkspaceState {
  project: NovelProject;
  projects: ProjectSummary[];
  chapters: ChapterItem[];
  characters: CharacterCard[];
  foreshadows: ForeshadowItem[];
  deconstructedBooks: DeconstructedBook[];
  fusionHistory: FusionBlueprint[];
  settings: AppSettings;
  dataDir: string;
}

export interface ExportFileRequest {
  defaultFileName: string;
  content: string;
  extension: 'md' | 'txt' | 'json' | 'csv';
}

export interface ImportTextResult {
  filePath: string;
  fileName: string;
  content: string;
}
