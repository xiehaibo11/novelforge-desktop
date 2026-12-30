import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc';
import type { DesktopApi } from '../shared/ipc';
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

const desktopApi: DesktopApi = {
  loadWorkspace: () => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_LOAD),
  updateProject: (patch: ProjectPatch, projectId?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_UPDATE, patch, projectId),
  createProject: (req: CreateProjectRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CREATE, req),
  switchProject: (projectId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_SWITCH, projectId),
  deleteProject: (projectId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_DELETE, projectId),
  saveChapters: (chapters: ChapterItem[], projectId?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.CHAPTERS_SAVE, chapters, projectId),
  saveCharacters: (characters: CharacterCard[], projectId?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.CHARACTERS_SAVE, characters, projectId),
  saveForeshadows: (foreshadows: ForeshadowItem[], projectId?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.FORESHADOWS_SAVE, foreshadows, projectId),
  saveStoryLedger: (ledger: StoryLedger, projectId?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.STORY_LEDGER_SAVE, ledger, projectId),
  generateChapterText: (req: ChapterGenerateRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.WRITER_GENERATE, req),
  onWriterProgress: (listener: (event: WriterProgressEvent) => void) => {
    const wrapped = (_ipcEvent: Electron.IpcRendererEvent, payload: WriterProgressEvent): void => {
      listener(payload);
    };
    ipcRenderer.on(IPC_CHANNELS.WRITER_PROGRESS, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.WRITER_PROGRESS, wrapped);
    };
  },
  stopWriting: () => ipcRenderer.invoke(IPC_CHANNELS.WRITER_STOP),
  planChapterSceneBeats: (req: PlanSceneBeatsRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.WRITER_PLAN_SCENE_BEATS, req),
  reviewChapter: (req: ChapterReviewRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.WRITER_REVIEW_CHAPTER, req),
  reviseChapterByReview: (req: ChapterReviseRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.WRITER_REVISE_CHAPTER, req),
  extractChapterLedger: (req: ExtractLedgerRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.WRITER_EXTRACT_LEDGER, req),
  launchFromBlueprint: (req: LaunchFromBlueprintRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.WRITER_LAUNCH_FROM_BLUEPRINT, req),
  resetProjectMemory: (projectId?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.WRITER_RESET_PROJECT_MEMORY, projectId),
  generateNextChapterOutline: (req: NextChapterOutlineRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.WRITER_GENERATE_NEXT_OUTLINE, req),
  checkTitlesUniqueness: (titles: string[], forceRefresh?: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.TITLE_CHECK_UNIQUENESS, titles, forceRefresh),
  replaceDuplicateTitle: (req: TitleReplaceRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.TITLE_REPLACE_DUPLICATE, req),
  fetchFanqieRanking: (req: FanqieFetchRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.FANQIE_FETCH_RANKING, req),
  batchFetchFanqie: (req: FanqieBatchRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.FANQIE_BATCH_FETCH, req),
  fetchFanqieDirectory: (bookId: string, forceRefresh?: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.FANQIE_FETCH_DIRECTORY, bookId, forceRefresh),
  getFanqieAuthStatus: () => ipcRenderer.invoke(IPC_CHANNELS.FANQIE_AUTH_STATUS),
  logoutFanqieAuth: () => ipcRenderer.invoke(IPC_CHANNELS.FANQIE_AUTH_LOGOUT),
  recommendFusionCompanions: (req: FusionRecommendRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.FANQIE_RECOMMEND_FUSION, req),
  deconstructBook: (req: DeconstructRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.FUSION_DECONSTRUCT, req),
  removeDeconstructedBook: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.FUSION_REMOVE_BOOK, id),
  clearDeconstructedBooks: () =>
    ipcRenderer.invoke(IPC_CHANNELS.FUSION_CLEAR_BOOKS),
  generateFusion: (req: FusionRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.FUSION_GENERATE, req),
  removeFusionBlueprint: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.FUSION_REMOVE_BLUEPRINT, id),
  clearFusionHistory: () =>
    ipcRenderer.invoke(IPC_CHANNELS.FUSION_CLEAR_HISTORY),
  detectAiFlavor: (text: string, customCliches?: string[], chapterId?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.DEAI_DETECT, text, customCliches, chapterId),
  rewriteDeAi: (text: string, options: DeAiOptions) =>
    ipcRenderer.invoke(IPC_CHANNELS.DEAI_REWRITE, text, options),
  polishChapter: (projectId: string, chapterId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.DEAI_POLISH_CHAPTER, projectId, chapterId),
  swapPolishedChapter: (projectId: string, chapterId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.DEAI_SWAP_POLISHED, projectId, chapterId),
  saveSettings: (settings: AppSettings) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE, settings),
  testLlmConnection: (settings: AppSettings) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_TEST_LLM, settings),
  listLlmModels: (settings: AppSettings) =>
    ipcRenderer.invoke(IPC_CHANNELS.LLM_LIST_MODELS, settings),
  getCliProviderAuthStatus: (provider: CliAuthProvider) =>
    ipcRenderer.invoke(IPC_CHANNELS.LLM_CLI_AUTH_STATUS, provider),
  loginCliProvider: (provider: CliAuthProvider) =>
    ipcRenderer.invoke(IPC_CHANNELS.LLM_CLI_AUTH_LOGIN, provider),
  logoutCliProvider: (provider: CliAuthProvider) =>
    ipcRenderer.invoke(IPC_CHANNELS.LLM_CLI_AUTH_LOGOUT, provider),
  importTextFile: () => ipcRenderer.invoke(IPC_CHANNELS.FILE_IMPORT_TEXT),
  exportTextFile: (req: ExportFileRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.FILE_EXPORT_TEXT, req),
  openDataDir: () => ipcRenderer.invoke(IPC_CHANNELS.SHELL_OPEN_DATA_DIR),
  openExternalUrl: (url: string) => ipcRenderer.invoke(IPC_CHANNELS.SHELL_OPEN_EXTERNAL, url),
  openInAppReader: (req: OpenReaderRequest) => ipcRenderer.invoke(IPC_CHANNELS.READER_OPEN, req),
  resizeInAppReader: (bounds: ReaderBounds) => ipcRenderer.invoke(IPC_CHANNELS.READER_RESIZE, bounds),
  reloadInAppReader: () => ipcRenderer.invoke(IPC_CHANNELS.READER_RELOAD),
  closeInAppReader: () => ipcRenderer.invoke(IPC_CHANNELS.READER_CLOSE),
  testPublishConnector: (config: PublishApiConfig) =>
    ipcRenderer.invoke(IPC_CHANNELS.PUBLISH_TEST_CONNECTOR, config),
  publishChapters: (req: PublishChapterRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.PUBLISH_CHAPTERS, req),
  checkPublishQuality: (chapterIds: string[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.PUBLISH_CHECK_QUALITY, chapterIds),
  exportPublishBundle: (req: PublishBundleExportRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.PUBLISH_EXPORT_BUNDLE, req),
  openCreatorPortal: (req: OpenCreatorPortalRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.CREATOR_PORTAL_OPEN, req),
  resizeCreatorPortal: (bounds: ReaderBounds) =>
    ipcRenderer.invoke(IPC_CHANNELS.CREATOR_PORTAL_RESIZE, bounds),
  reloadCreatorPortal: () => ipcRenderer.invoke(IPC_CHANNELS.CREATOR_PORTAL_RELOAD),
  closeCreatorPortal: () => ipcRenderer.invoke(IPC_CHANNELS.CREATOR_PORTAL_CLOSE),
  getCreatorPortalAuthStatus: (platform: CreatorPlatformId) =>
    ipcRenderer.invoke(IPC_CHANNELS.CREATOR_PORTAL_AUTH_STATUS, platform),
  getAllCreatorPortalAuthStatuses: () =>
    ipcRenderer.invoke(IPC_CHANNELS.CREATOR_PORTAL_ALL_AUTH_STATUS),
  logoutCreatorPortal: (platform: CreatorPlatformId) =>
    ipcRenderer.invoke(IPC_CHANNELS.CREATOR_PORTAL_LOGOUT, platform),
  checkComfyUiHealth: (config?: ComfyUiConfig) =>
    ipcRenderer.invoke(IPC_CHANNELS.VIDEO_COMFY_HEALTH, config),
  generateDramaStoryboard: (req: DramaStoryboardRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.VIDEO_GENERATE_STORYBOARD, req),
  saveDramaEpisodes: (episodes: DramaEpisode[], projectId?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.VIDEO_SAVE_EPISODES, episodes, projectId),
  renderDramaShot: (req: DramaRenderShotRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.VIDEO_RENDER_SHOT, req),
  composeDramaEpisode: (req: DramaComposeRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.VIDEO_COMPOSE_EPISODE, req),
  runDramaOneClick: (req: DramaOneClickRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.VIDEO_RUN_ONE_CLICK, req),
  cancelVideoJob: () => ipcRenderer.invoke(IPC_CHANNELS.VIDEO_CANCEL_JOB),
  onVideoProgress: (listener: (event: VideoPipelineProgressEvent) => void) => {
    const wrapped = (
      _ipcEvent: Electron.IpcRendererEvent,
      payload: VideoPipelineProgressEvent,
    ): void => {
      listener(payload);
    };
    ipcRenderer.on(IPC_CHANNELS.VIDEO_PROGRESS, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.VIDEO_PROGRESS, wrapped);
    };
  },
  openVideoOutputDir: (dirPath?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.VIDEO_OPEN_OUTPUT_DIR, dirPath),
  importComfyWorkflowJson: () => ipcRenderer.invoke(IPC_CHANNELS.VIDEO_IMPORT_WORKFLOW_JSON),
  launchLocalComfyUi: () => ipcRenderer.invoke(IPC_CHANNELS.VIDEO_LAUNCH_LOCAL_COMFY),
  loadProjectChatSession: (projectId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CHAT_LOAD, projectId),
  clearProjectChatSession: (projectId: string, creationMode?: ProjectCreationMode) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CHAT_CLEAR, projectId, creationMode),
  updateProjectChatPrefs: (projectId: string, patch: ProjectChatPrefsPatch) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CHAT_UPDATE_PREFS, projectId, patch),
  sendProjectChatMessage: (req: ProjectChatSendRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CHAT_SEND, req),
  abortProjectChatMessage: (requestId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CHAT_ABORT, requestId),
  onProjectChatStream: (listener: (event: ProjectChatStreamEvent) => void) => {
    const wrapped = (
      _ipcEvent: Electron.IpcRendererEvent,
      payload: ProjectChatStreamEvent,
    ): void => {
      listener(payload);
    };
    ipcRenderer.on(IPC_CHANNELS.PROJECT_CHAT_STREAM, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.PROJECT_CHAT_STREAM, wrapped);
    };
  },
  applyProjectProposal: (req: ApplyProjectProposalRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CHAT_APPLY_PROPOSAL, req),
  extractCustomSkillFromNotes: (req: ExtractCustomSkillRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.SKILLS_EXTRACT_CUSTOM, req),
};

contextBridge.exposeInMainWorld('desktopApi', desktopApi);
