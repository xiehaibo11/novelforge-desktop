// 界面层拿到的 desktopApi：原来由 Electron preload 经 IPC 转发，现在直接调进程内的通道注册表。
import { invokeChannel } from '../main/ipc/registerChannel';
import { onUiEvent } from '../main/ipc/uiEvents';
import { IPC_CHANNELS } from '../shared/ipc';
import type { DesktopApi, IpcChannel } from '../shared/ipc';
import type {
  ApplyProjectProposalRequest,
  AppSettings,
  ChapterGenerateRequest,
  ChapterItem,
  ChapterReviewRequest,
  ChapterReviseRequest,
  CharacterCard,
  CliAuthProvider,
  ComfyUiConfig,
  CreateProjectRequest,
  CreatorPlatformId,
  DeAiOptions,
  DeconstructRequest,
  DramaComposeRequest,
  DramaEpisode,
  DramaOneClickRequest,
  DramaRenderShotRequest,
  DramaStoryboardRequest,
  ExportFileRequest,
  ExtractCustomSkillRequest,
  ExtractLedgerRequest,
  FanqieBatchRequest,
  FanqieFetchRequest,
  ForeshadowItem,
  FusionRecommendRequest,
  FusionRequest,
  LaunchFromBlueprintRequest,
  NextChapterOutlineRequest,
  OpenCreatorPortalRequest,
  OpenReaderRequest,
  PlanSceneBeatsRequest,
  ProjectChatPrefsPatch,
  ProjectChatSendRequest,
  ProjectChatStreamEvent,
  ProjectCreationMode,
  ProjectPatch,
  PublishApiConfig,
  PublishBundleExportRequest,
  PublishChapterRequest,
  ReaderBounds,
  StoryLedger,
  TitleReplaceRequest,
  VideoPipelineProgressEvent,
  WriterProgressEvent,
} from '../shared/types';

/** 原来跨进程时参数和结果都会被复制一份；同在一个环境里也照做，免得核心和界面改到同一个对象 */
async function invoke<T>(channel: IpcChannel, ...args: unknown[]): Promise<T> {
  const result = await invokeChannel(channel, structuredClone(args));
  return structuredClone(result) as T;
}

export function createDesktopApi(): DesktopApi {
  return {
    loadWorkspace: () => invoke(IPC_CHANNELS.WORKSPACE_LOAD),
    updateProject: (patch: ProjectPatch, projectId?: string) =>
      invoke(IPC_CHANNELS.PROJECT_UPDATE, patch, projectId),
    createProject: (req: CreateProjectRequest) =>
      invoke(IPC_CHANNELS.PROJECT_CREATE, req),
    switchProject: (projectId: string) =>
      invoke(IPC_CHANNELS.PROJECT_SWITCH, projectId),
    deleteProject: (projectId: string) =>
      invoke(IPC_CHANNELS.PROJECT_DELETE, projectId),
    saveChapters: (chapters: ChapterItem[], projectId?: string) =>
      invoke(IPC_CHANNELS.CHAPTERS_SAVE, chapters, projectId),
    saveCharacters: (characters: CharacterCard[], projectId?: string) =>
      invoke(IPC_CHANNELS.CHARACTERS_SAVE, characters, projectId),
    saveForeshadows: (foreshadows: ForeshadowItem[], projectId?: string) =>
      invoke(IPC_CHANNELS.FORESHADOWS_SAVE, foreshadows, projectId),
    saveStoryLedger: (ledger: StoryLedger, projectId?: string) =>
      invoke(IPC_CHANNELS.STORY_LEDGER_SAVE, ledger, projectId),
    generateChapterText: (req: ChapterGenerateRequest) =>
      invoke(IPC_CHANNELS.WRITER_GENERATE, req),
    onWriterProgress: (listener: (event: WriterProgressEvent) => void) => onUiEvent(IPC_CHANNELS.WRITER_PROGRESS, listener),
    stopWriting: () => invoke(IPC_CHANNELS.WRITER_STOP),
    planChapterSceneBeats: (req: PlanSceneBeatsRequest) =>
      invoke(IPC_CHANNELS.WRITER_PLAN_SCENE_BEATS, req),
    reviewChapter: (req: ChapterReviewRequest) =>
      invoke(IPC_CHANNELS.WRITER_REVIEW_CHAPTER, req),
    reviseChapterByReview: (req: ChapterReviseRequest) =>
      invoke(IPC_CHANNELS.WRITER_REVISE_CHAPTER, req),
    extractChapterLedger: (req: ExtractLedgerRequest) =>
      invoke(IPC_CHANNELS.WRITER_EXTRACT_LEDGER, req),
    launchFromBlueprint: (req: LaunchFromBlueprintRequest) =>
      invoke(IPC_CHANNELS.WRITER_LAUNCH_FROM_BLUEPRINT, req),
    resetProjectMemory: (projectId?: string) =>
      invoke(IPC_CHANNELS.WRITER_RESET_PROJECT_MEMORY, projectId),
    generateNextChapterOutline: (req: NextChapterOutlineRequest) =>
      invoke(IPC_CHANNELS.WRITER_GENERATE_NEXT_OUTLINE, req),
    checkTitlesUniqueness: (titles: string[], forceRefresh?: boolean) =>
      invoke(IPC_CHANNELS.TITLE_CHECK_UNIQUENESS, titles, forceRefresh),
    replaceDuplicateTitle: (req: TitleReplaceRequest) =>
      invoke(IPC_CHANNELS.TITLE_REPLACE_DUPLICATE, req),
    fetchFanqieRanking: (req: FanqieFetchRequest) =>
      invoke(IPC_CHANNELS.FANQIE_FETCH_RANKING, req),
    batchFetchFanqie: (req: FanqieBatchRequest) =>
      invoke(IPC_CHANNELS.FANQIE_BATCH_FETCH, req),
    fetchFanqieDirectory: (bookId: string, forceRefresh?: boolean) =>
      invoke(IPC_CHANNELS.FANQIE_FETCH_DIRECTORY, bookId, forceRefresh),
    getFanqieAuthStatus: () => invoke(IPC_CHANNELS.FANQIE_AUTH_STATUS),
    logoutFanqieAuth: () => invoke(IPC_CHANNELS.FANQIE_AUTH_LOGOUT),
    recommendFusionCompanions: (req: FusionRecommendRequest) =>
      invoke(IPC_CHANNELS.FANQIE_RECOMMEND_FUSION, req),
    deconstructBook: (req: DeconstructRequest) =>
      invoke(IPC_CHANNELS.FUSION_DECONSTRUCT, req),
    removeDeconstructedBook: (id: string) =>
      invoke(IPC_CHANNELS.FUSION_REMOVE_BOOK, id),
    clearDeconstructedBooks: () =>
      invoke(IPC_CHANNELS.FUSION_CLEAR_BOOKS),
    generateFusion: (req: FusionRequest) =>
      invoke(IPC_CHANNELS.FUSION_GENERATE, req),
    removeFusionBlueprint: (id: string) =>
      invoke(IPC_CHANNELS.FUSION_REMOVE_BLUEPRINT, id),
    clearFusionHistory: () =>
      invoke(IPC_CHANNELS.FUSION_CLEAR_HISTORY),
    detectAiFlavor: (text: string, customCliches?: string[], chapterId?: string) =>
      invoke(IPC_CHANNELS.DEAI_DETECT, text, customCliches, chapterId),
    rewriteDeAi: (text: string, options: DeAiOptions) =>
      invoke(IPC_CHANNELS.DEAI_REWRITE, text, options),
    polishChapter: (projectId: string, chapterId: string) =>
      invoke(IPC_CHANNELS.DEAI_POLISH_CHAPTER, projectId, chapterId),
    swapPolishedChapter: (projectId: string, chapterId: string) =>
      invoke(IPC_CHANNELS.DEAI_SWAP_POLISHED, projectId, chapterId),
    saveSettings: (settings: AppSettings) =>
      invoke(IPC_CHANNELS.SETTINGS_SAVE, settings),
    testLlmConnection: (settings: AppSettings) =>
      invoke(IPC_CHANNELS.SETTINGS_TEST_LLM, settings),
    listLlmModels: (settings: AppSettings) =>
      invoke(IPC_CHANNELS.LLM_LIST_MODELS, settings),
    getCliProviderAuthStatus: (provider: CliAuthProvider) =>
      invoke(IPC_CHANNELS.LLM_CLI_AUTH_STATUS, provider),
    loginCliProvider: (provider: CliAuthProvider) =>
      invoke(IPC_CHANNELS.LLM_CLI_AUTH_LOGIN, provider),
    logoutCliProvider: (provider: CliAuthProvider) =>
      invoke(IPC_CHANNELS.LLM_CLI_AUTH_LOGOUT, provider),
    importTextFile: () => invoke(IPC_CHANNELS.FILE_IMPORT_TEXT),
    exportTextFile: (req: ExportFileRequest) =>
      invoke(IPC_CHANNELS.FILE_EXPORT_TEXT, req),
    openDataDir: () => invoke(IPC_CHANNELS.SHELL_OPEN_DATA_DIR),
    openExternalUrl: (url: string) => invoke(IPC_CHANNELS.SHELL_OPEN_EXTERNAL, url),
    openInAppReader: (req: OpenReaderRequest) => invoke(IPC_CHANNELS.READER_OPEN, req),
    resizeInAppReader: (bounds: ReaderBounds) => invoke(IPC_CHANNELS.READER_RESIZE, bounds),
    reloadInAppReader: () => invoke(IPC_CHANNELS.READER_RELOAD),
    closeInAppReader: () => invoke(IPC_CHANNELS.READER_CLOSE),
    testPublishConnector: (config: PublishApiConfig) =>
      invoke(IPC_CHANNELS.PUBLISH_TEST_CONNECTOR, config),
    publishChapters: (req: PublishChapterRequest) =>
      invoke(IPC_CHANNELS.PUBLISH_CHAPTERS, req),
    checkPublishQuality: (chapterIds: string[]) =>
      invoke(IPC_CHANNELS.PUBLISH_CHECK_QUALITY, chapterIds),
    exportPublishBundle: (req: PublishBundleExportRequest) =>
      invoke(IPC_CHANNELS.PUBLISH_EXPORT_BUNDLE, req),
    openCreatorPortal: (req: OpenCreatorPortalRequest) =>
      invoke(IPC_CHANNELS.CREATOR_PORTAL_OPEN, req),
    resizeCreatorPortal: (bounds: ReaderBounds) =>
      invoke(IPC_CHANNELS.CREATOR_PORTAL_RESIZE, bounds),
    reloadCreatorPortal: () => invoke(IPC_CHANNELS.CREATOR_PORTAL_RELOAD),
    closeCreatorPortal: () => invoke(IPC_CHANNELS.CREATOR_PORTAL_CLOSE),
    getCreatorPortalAuthStatus: (platform: CreatorPlatformId) =>
      invoke(IPC_CHANNELS.CREATOR_PORTAL_AUTH_STATUS, platform),
    getAllCreatorPortalAuthStatuses: () =>
      invoke(IPC_CHANNELS.CREATOR_PORTAL_ALL_AUTH_STATUS),
    logoutCreatorPortal: (platform: CreatorPlatformId) =>
      invoke(IPC_CHANNELS.CREATOR_PORTAL_LOGOUT, platform),
    checkComfyUiHealth: (config?: ComfyUiConfig) =>
      invoke(IPC_CHANNELS.VIDEO_COMFY_HEALTH, config),
    generateDramaStoryboard: (req: DramaStoryboardRequest) =>
      invoke(IPC_CHANNELS.VIDEO_GENERATE_STORYBOARD, req),
    saveDramaEpisodes: (episodes: DramaEpisode[], projectId?: string) =>
      invoke(IPC_CHANNELS.VIDEO_SAVE_EPISODES, episodes, projectId),
    renderDramaShot: (req: DramaRenderShotRequest) =>
      invoke(IPC_CHANNELS.VIDEO_RENDER_SHOT, req),
    composeDramaEpisode: (req: DramaComposeRequest) =>
      invoke(IPC_CHANNELS.VIDEO_COMPOSE_EPISODE, req),
    runDramaOneClick: (req: DramaOneClickRequest) =>
      invoke(IPC_CHANNELS.VIDEO_RUN_ONE_CLICK, req),
    cancelVideoJob: () => invoke(IPC_CHANNELS.VIDEO_CANCEL_JOB),
    onVideoProgress: (listener: (event: VideoPipelineProgressEvent) => void) => onUiEvent(IPC_CHANNELS.VIDEO_PROGRESS, listener),
    openVideoOutputDir: (dirPath?: string) =>
      invoke(IPC_CHANNELS.VIDEO_OPEN_OUTPUT_DIR, dirPath),
    importComfyWorkflowJson: () => invoke(IPC_CHANNELS.VIDEO_IMPORT_WORKFLOW_JSON),
    launchLocalComfyUi: () => invoke(IPC_CHANNELS.VIDEO_LAUNCH_LOCAL_COMFY),
    loadProjectChatSession: (projectId: string) =>
      invoke(IPC_CHANNELS.PROJECT_CHAT_LOAD, projectId),
    clearProjectChatSession: (projectId: string, creationMode?: ProjectCreationMode) =>
      invoke(IPC_CHANNELS.PROJECT_CHAT_CLEAR, projectId, creationMode),
    updateProjectChatPrefs: (projectId: string, patch: ProjectChatPrefsPatch) =>
      invoke(IPC_CHANNELS.PROJECT_CHAT_UPDATE_PREFS, projectId, patch),
    sendProjectChatMessage: (req: ProjectChatSendRequest) =>
      invoke(IPC_CHANNELS.PROJECT_CHAT_SEND, req),
    abortProjectChatMessage: (requestId: string) =>
      invoke(IPC_CHANNELS.PROJECT_CHAT_ABORT, requestId),
    onProjectChatStream: (listener: (event: ProjectChatStreamEvent) => void) => onUiEvent(IPC_CHANNELS.PROJECT_CHAT_STREAM, listener),
    applyProjectProposal: (req: ApplyProjectProposalRequest) =>
      invoke(IPC_CHANNELS.PROJECT_CHAT_APPLY_PROPOSAL, req),
    extractCustomSkillFromNotes: (req: ExtractCustomSkillRequest) =>
      invoke(IPC_CHANNELS.SKILLS_EXTRACT_CUSTOM, req),
  };
}
