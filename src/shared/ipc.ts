import type {
  AiDetectionReport,
  ApplyProjectProposalRequest,
  AppSettings,
  ChapterGenerateRequest,
  ChapterGenerateResponse,
  ChapterItem,
  ChapterQualityGateResult,
  ChapterReviewReport,
  ChapterReviewRequest,
  ChapterReviseRequest,
  ChapterReviseResponse,
  CharacterCard,
  CliAuthProvider,
  CliProviderAuthStatus,
  ComfyUiConfig,
  ComfyUiHealthStatus,
  CreateProjectRequest,
  CreatorPlatformId,
  CreatorPortalAuthStatus,
  CustomWriterSkill,
  DeAiOptions,
  ChapterPolishResult,
  DeAiResult,
  DeconstructRequest,
  DeconstructedBook,
  DramaComposeRequest,
  DramaEpisode,
  DramaOneClickRequest,
  DramaRenderShotRequest,
  DramaStoryboardRequest,
  ExportFileRequest,
  ExtractCustomSkillRequest,
  ExtractLedgerRequest,
  ExtractLedgerResponse,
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
  LaunchFromBlueprintRequest,
  NextChapterOutlineRequest,
  NextChapterOutlineResponse,
  NovelProject,
  ProjectChatPrefsPatch,
  ProjectChatSendRequest,
  ProjectChatSendResponse,
  ProjectChatSession,
  ProjectChatStreamEvent,
  ProjectCreationMode,
  ProjectPatch,
  OpenCreatorPortalRequest,
  OpenReaderRequest,
  PlanSceneBeatsRequest,
  PlanSceneBeatsResponse,
  ProviderModelList,
  PublishApiConfig,
  PublishBatchResponse,
  PublishBundleExportRequest,
  PublishChapterRequest,
  ReaderBounds,
  Result,
  StoryLedger,
  TitleReplaceRequest,
  TitleReplaceResponse,
  TitleUniquenessReport,
  VideoPipelineProgressEvent,
  WorkspaceState,
  WriterProgressEvent,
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
  STORY_LEDGER_SAVE: 'writer:saveStoryLedger',
  WRITER_GENERATE: 'writer:generate',
  WRITER_PROGRESS: 'writer:progress',
  WRITER_STOP: 'writer:stop',
  WRITER_PLAN_SCENE_BEATS: 'writer:planSceneBeats',
  WRITER_REVIEW_CHAPTER: 'writer:reviewChapter',
  WRITER_REVISE_CHAPTER: 'writer:reviseChapter',
  WRITER_EXTRACT_LEDGER: 'writer:extractLedger',
  WRITER_LAUNCH_FROM_BLUEPRINT: 'writer:launchFromBlueprint',
  WRITER_RESET_PROJECT_MEMORY: 'writer:resetProjectMemory',
  WRITER_GENERATE_NEXT_OUTLINE: 'writer:generateNextOutline',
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
  FUSION_CLEAR_BOOKS: 'fusion:clearBooks',
  FUSION_GENERATE: 'fusion:generate',
  FUSION_REMOVE_BLUEPRINT: 'fusion:removeBlueprint',
  FUSION_CLEAR_HISTORY: 'fusion:clearHistory',
  DEAI_DETECT: 'deai:detect',
  DEAI_REWRITE: 'deai:rewrite',
  DEAI_POLISH_CHAPTER: 'deai:polishChapter',
  DEAI_SWAP_POLISHED: 'deai:swapPolished',
  SETTINGS_SAVE: 'settings:save',
  SETTINGS_TEST_LLM: 'settings:testLlm',
  LLM_LIST_MODELS: 'llm:listModels',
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
  PUBLISH_TEST_CONNECTOR: 'publish:testConnector',
  PUBLISH_CHAPTERS: 'publish:chapters',
  PUBLISH_CHECK_QUALITY: 'publish:checkQuality',
  PUBLISH_EXPORT_BUNDLE: 'publish:exportBundle',
  CREATOR_PORTAL_OPEN: 'creatorPortal:open',
  CREATOR_PORTAL_RESIZE: 'creatorPortal:resize',
  CREATOR_PORTAL_RELOAD: 'creatorPortal:reload',
  CREATOR_PORTAL_CLOSE: 'creatorPortal:close',
  CREATOR_PORTAL_AUTH_STATUS: 'creatorPortal:authStatus',
  CREATOR_PORTAL_ALL_AUTH_STATUS: 'creatorPortal:allAuthStatus',
  CREATOR_PORTAL_LOGOUT: 'creatorPortal:logout',
  VIDEO_COMFY_HEALTH: 'video:comfyHealth',
  VIDEO_GENERATE_STORYBOARD: 'video:generateStoryboard',
  VIDEO_SAVE_EPISODES: 'video:saveEpisodes',
  VIDEO_RENDER_SHOT: 'video:renderShot',
  VIDEO_COMPOSE_EPISODE: 'video:composeEpisode',
  VIDEO_RUN_ONE_CLICK: 'video:runOneClick',
  VIDEO_CANCEL_JOB: 'video:cancelJob',
  VIDEO_PROGRESS: 'video:progress',
  VIDEO_OPEN_OUTPUT_DIR: 'video:openOutputDir',
  VIDEO_IMPORT_WORKFLOW_JSON: 'video:importWorkflowJson',
  VIDEO_LAUNCH_LOCAL_COMFY: 'video:launchLocalComfy',
  PROJECT_CHAT_LOAD: 'projectChat:load',
  PROJECT_CHAT_CLEAR: 'projectChat:clear',
  PROJECT_CHAT_UPDATE_PREFS: 'projectChat:updatePrefs',
  PROJECT_CHAT_SEND: 'projectChat:send',
  PROJECT_CHAT_ABORT: 'projectChat:abort',
  PROJECT_CHAT_STREAM: 'projectChat:stream',
  PROJECT_CHAT_APPLY_PROPOSAL: 'projectChat:applyProposal',
  SKILLS_EXTRACT_CUSTOM: 'skills:extractCustom',
} as const;

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];

export interface DesktopApi {
  loadWorkspace: () => Promise<Result<WorkspaceState>>;
  updateProject: (patch: ProjectPatch, projectId?: string) => Promise<Result<NovelProject>>;
  createProject: (req: CreateProjectRequest) => Promise<Result<WorkspaceState>>;
  switchProject: (projectId: string) => Promise<Result<WorkspaceState>>;
  deleteProject: (projectId: string) => Promise<Result<WorkspaceState>>;
  saveChapters: (chapters: ChapterItem[], projectId?: string) => Promise<Result<ChapterItem[]>>;
  saveCharacters: (characters: CharacterCard[], projectId?: string) => Promise<Result<CharacterCard[]>>;
  saveForeshadows: (foreshadows: ForeshadowItem[], projectId?: string) => Promise<Result<ForeshadowItem[]>>;
  saveStoryLedger: (ledger: StoryLedger, projectId?: string) => Promise<Result<StoryLedger>>;
  generateChapterText: (req: ChapterGenerateRequest) => Promise<Result<ChapterGenerateResponse>>;
  onWriterProgress: (listener: (event: WriterProgressEvent) => void) => () => void;
  stopWriting: () => Promise<Result<void>>;
  planChapterSceneBeats: (req: PlanSceneBeatsRequest) => Promise<Result<PlanSceneBeatsResponse>>;
  reviewChapter: (req: ChapterReviewRequest) => Promise<Result<ChapterReviewReport>>;
  reviseChapterByReview: (req: ChapterReviseRequest) => Promise<Result<ChapterReviseResponse>>;
  extractChapterLedger: (req: ExtractLedgerRequest) => Promise<Result<ExtractLedgerResponse>>;
  launchFromBlueprint: (req: LaunchFromBlueprintRequest) => Promise<Result<WorkspaceState>>;
  resetProjectMemory: (projectId?: string) => Promise<Result<WorkspaceState>>;
  generateNextChapterOutline: (
    req: NextChapterOutlineRequest,
  ) => Promise<Result<NextChapterOutlineResponse>>;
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
  clearDeconstructedBooks: () => Promise<Result<DeconstructedBook[]>>;
  generateFusion: (req: FusionRequest) => Promise<Result<FusionBlueprint>>;
  removeFusionBlueprint: (id: string) => Promise<Result<FusionBlueprint[]>>;
  clearFusionHistory: () => Promise<Result<FusionBlueprint[]>>;
  /** 传了 chapterId 且正文没变时，分数顺手存到那一章 */
  detectAiFlavor: (text: string, customCliches?: string[], chapterId?: string) => Promise<Result<AiDetectionReport>>;
  rewriteDeAi: (text: string, options: DeAiOptions) => Promise<Result<DeAiResult>>;
  /** 一键精修一章，改好直接存回，原文留在 otherVersion */
  polishChapter: (projectId: string, chapterId: string) => Promise<Result<ChapterPolishResult>>;
  /** 在精修版和原文之间换 */
  swapPolishedChapter: (projectId: string, chapterId: string) => Promise<Result<ChapterItem>>;
  saveSettings: (settings: AppSettings) => Promise<Result<AppSettings>>;
  testLlmConnection: (settings: AppSettings) => Promise<Result<{ latencyMs: number; model: string; preview: string }>>;
  listLlmModels: (settings: AppSettings) => Promise<Result<ProviderModelList>>;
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
  testPublishConnector: (
    config: PublishApiConfig,
  ) => Promise<Result<{ latencyMs: number; target: string; detail: string }>>;
  publishChapters: (req: PublishChapterRequest) => Promise<Result<PublishBatchResponse>>;
  checkPublishQuality: (chapterIds: string[]) => Promise<Result<ChapterQualityGateResult[]>>;
  exportPublishBundle: (
    req: PublishBundleExportRequest,
  ) => Promise<Result<{ savedPath: string; exportedCount: number } | null>>;
  openCreatorPortal: (req: OpenCreatorPortalRequest) => Promise<Result<string>>;
  resizeCreatorPortal: (bounds: ReaderBounds) => Promise<Result<void>>;
  reloadCreatorPortal: () => Promise<Result<void>>;
  closeCreatorPortal: () => Promise<Result<void>>;
  getCreatorPortalAuthStatus: (
    platform: CreatorPlatformId,
  ) => Promise<Result<CreatorPortalAuthStatus>>;
  getAllCreatorPortalAuthStatuses: () => Promise<Result<CreatorPortalAuthStatus[]>>;
  logoutCreatorPortal: (
    platform: CreatorPlatformId,
  ) => Promise<Result<CreatorPortalAuthStatus>>;
  checkComfyUiHealth: (config?: ComfyUiConfig) => Promise<Result<ComfyUiHealthStatus>>;
  generateDramaStoryboard: (req: DramaStoryboardRequest) => Promise<Result<DramaEpisode>>;
  saveDramaEpisodes: (episodes: DramaEpisode[], projectId?: string) => Promise<Result<DramaEpisode[]>>;
  renderDramaShot: (req: DramaRenderShotRequest) => Promise<Result<DramaEpisode>>;
  composeDramaEpisode: (req: DramaComposeRequest) => Promise<Result<DramaEpisode>>;
  runDramaOneClick: (req: DramaOneClickRequest) => Promise<Result<DramaEpisode>>;
  cancelVideoJob: () => Promise<Result<{ cancelled: boolean }>>;
  onVideoProgress: (listener: (event: VideoPipelineProgressEvent) => void) => () => void;
  openVideoOutputDir: (dirPath?: string) => Promise<Result<string>>;
  importComfyWorkflowJson: () => Promise<Result<{ fileName: string; content: string } | null>>;
  launchLocalComfyUi: () => Promise<Result<{ launched: boolean; path?: string; message: string }>>;
  loadProjectChatSession: (projectId: string) => Promise<Result<ProjectChatSession>>;
  clearProjectChatSession: (
    projectId: string,
    creationMode?: ProjectCreationMode,
  ) => Promise<Result<ProjectChatSession>>;
  updateProjectChatPrefs: (
    projectId: string,
    patch: ProjectChatPrefsPatch,
  ) => Promise<Result<ProjectChatSession>>;
  sendProjectChatMessage: (req: ProjectChatSendRequest) => Promise<Result<ProjectChatSendResponse>>;
  abortProjectChatMessage: (requestId: string) => Promise<Result<{ aborted: boolean }>>;
  onProjectChatStream: (listener: (event: ProjectChatStreamEvent) => void) => () => void;
  applyProjectProposal: (req: ApplyProjectProposalRequest) => Promise<Result<WorkspaceState>>;
  extractCustomSkillFromNotes: (req: ExtractCustomSkillRequest) => Promise<Result<CustomWriterSkill>>;
}
