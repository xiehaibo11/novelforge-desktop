import type {
  AiDetectionReport,
  AppSettings,
  ChapterAiSummary,
  ChapterGenerateRequest,
  ChapterGenerateResponse,
  ChapterItem,
  CharacterCard,
  CliAuthProvider,
  CliProviderAuthStatus,
  CreateProjectRequest,
  DeAiOptions,
  DeAiResult,
  DeconstructRequest,
  DeconstructedBook,
  ExportFileRequest,
  FanqieAuthSessionStatus,
  FanqieBatchRequest,
  FanqieBatchResponse,
  FanqieBookDirectoryResponse,
  FanqieFetchRequest,
  FanqieFetchResponse,
  ForeshadowItem,
  FusionBlueprint,
  FusionRecommendRequest,
  FusionRecommendResponse,
  FusionRequest,
  ImportTextResult,
  NovelProject,
  OpenReaderRequest,
  ReaderBounds,
  Result,
  TitleGenerateRequest,
  TitleIdea,
  TitleReplaceRequest,
  TitleReplaceResponse,
  TitleUniquenessReport,
  WorkspaceState,
} from './types';

export const IPC_CHANNELS = {
  WORKSPACE_LOAD: 'workspace:load',
  PROJECT_UPDATE: 'project:update',
  PROJECT_CREATE: 'project:create',
  PROJECT_SWITCH: 'project:switch',
  PROJECT_DELETE: 'project:delete',
  CHAPTERS_SAVE: 'writer:saveChapters',
  CHARACTERS_SAVE: 'writer:saveCharacters',
  FORESHADOWS_SAVE: 'writer:saveForeshadows',
  WRITER_GENERATE: 'writer:generate',
  WRITER_SCAN_BOOK_AI: 'writer:scanBookAi',
  TITLE_GENERATE: 'title:generate',
  TITLE_CHECK_UNIQUENESS: 'title:checkUniqueness',
  TITLE_REPLACE_DUPLICATE: 'title:replaceDuplicate',
  FANQIE_FETCH_RANKING: 'fanqie:fetchRanking',
  FANQIE_BATCH_FETCH: 'fanqie:batchFetch',
  FANQIE_FETCH_DIRECTORY: 'fanqie:fetchDirectory',
  FANQIE_AUTH_STATUS: 'fanqie:authStatus',
  FANQIE_AUTH_LOGOUT: 'fanqie:authLogout',
  FANQIE_RECOMMEND_FUSION: 'fanqie:recommendFusion',
  FUSION_DECONSTRUCT: 'fusion:deconstruct',
  FUSION_REMOVE_BOOK: 'fusion:removeBook',
  FUSION_GENERATE: 'fusion:generate',
  DEAI_DETECT: 'deai:detect',
  DEAI_REWRITE: 'deai:rewrite',
  SETTINGS_SAVE: 'settings:save',
  SETTINGS_TEST_LLM: 'settings:testLlm',
  LLM_CLI_AUTH_STATUS: 'llm:cliAuthStatus',
  LLM_CLI_AUTH_LOGIN: 'llm:cliAuthLogin',
  LLM_CLI_AUTH_LOGOUT: 'llm:cliAuthLogout',
  FILE_IMPORT_TEXT: 'file:importText',
  FILE_EXPORT_TEXT: 'file:exportText',
  SHELL_OPEN_DATA_DIR: 'shell:openDataDir',
  SHELL_OPEN_EXTERNAL: 'shell:openExternal',
  READER_OPEN: 'reader:open',
  READER_RESIZE: 'reader:resize',
  READER_RELOAD: 'reader:reload',
  READER_CLOSE: 'reader:close',
} as const;

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];

export interface DesktopApi {
  loadWorkspace: () => Promise<Result<WorkspaceState>>;
  updateProject: (patch: Partial<NovelProject>) => Promise<Result<NovelProject>>;
  createProject: (req: CreateProjectRequest) => Promise<Result<WorkspaceState>>;
  switchProject: (projectId: string) => Promise<Result<WorkspaceState>>;
  deleteProject: (projectId: string) => Promise<Result<WorkspaceState>>;
  saveChapters: (chapters: ChapterItem[]) => Promise<Result<ChapterItem[]>>;
  saveCharacters: (characters: CharacterCard[]) => Promise<Result<CharacterCard[]>>;
  saveForeshadows: (foreshadows: ForeshadowItem[]) => Promise<Result<ForeshadowItem[]>>;
  generateChapterText: (req: ChapterGenerateRequest) => Promise<Result<ChapterGenerateResponse>>;
  scanBookAiHealth: (customCliches?: string[]) => Promise<Result<ChapterAiSummary[]>>;
  generateTitles: (req: TitleGenerateRequest) => Promise<Result<TitleIdea[]>>;
  checkTitlesUniqueness: (
    titles: string[],
    forceRefresh?: boolean,
  ) => Promise<Result<TitleUniquenessReport[]>>;
  replaceDuplicateTitle: (req: TitleReplaceRequest) => Promise<Result<TitleReplaceResponse>>;
  fetchFanqieRanking: (req: FanqieFetchRequest) => Promise<Result<FanqieFetchResponse>>;
  batchFetchFanqie: (req: FanqieBatchRequest) => Promise<Result<FanqieBatchResponse>>;
  fetchFanqieDirectory: (
    bookId: string,
    forceRefresh?: boolean,
  ) => Promise<Result<FanqieBookDirectoryResponse>>;
  getFanqieAuthStatus: () => Promise<Result<FanqieAuthSessionStatus>>;
  logoutFanqieAuth: () => Promise<Result<FanqieAuthSessionStatus>>;
  recommendFusionCompanions: (
    req: FusionRecommendRequest,
  ) => Promise<Result<FusionRecommendResponse>>;
  deconstructBook: (req: DeconstructRequest) => Promise<Result<DeconstructedBook>>;
  removeDeconstructedBook: (id: string) => Promise<Result<DeconstructedBook[]>>;
  generateFusion: (req: FusionRequest) => Promise<Result<FusionBlueprint>>;
  detectAiFlavor: (text: string, customCliches?: string[]) => Promise<Result<AiDetectionReport>>;
  rewriteDeAi: (text: string, options: DeAiOptions) => Promise<Result<DeAiResult>>;
  saveSettings: (settings: AppSettings) => Promise<Result<AppSettings>>;
  testLlmConnection: (settings: AppSettings) => Promise<Result<{ latencyMs: number; model: string; preview: string }>>;
  getCliProviderAuthStatus: (provider: CliAuthProvider) => Promise<Result<CliProviderAuthStatus>>;
  loginCliProvider: (provider: CliAuthProvider) => Promise<Result<CliProviderAuthStatus>>;
  logoutCliProvider: (provider: CliAuthProvider) => Promise<Result<CliProviderAuthStatus>>;
  importTextFile: () => Promise<Result<ImportTextResult | null>>;
  exportTextFile: (req: ExportFileRequest) => Promise<Result<{ savedPath: string } | null>>;
  openDataDir: () => Promise<Result<string>>;
  openExternalUrl: (url: string) => Promise<Result<string>>;
  openInAppReader: (req: OpenReaderRequest) => Promise<Result<string>>;
  resizeInAppReader: (bounds: ReaderBounds) => Promise<Result<void>>;
  reloadInAppReader: () => Promise<Result<void>>;
  closeInAppReader: () => Promise<Result<void>>;
}
