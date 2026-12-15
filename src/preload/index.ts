import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc';
import type { DesktopApi } from '../shared/ipc';
import type {
  AppSettings,
  ChapterGenerateRequest,
  ChapterItem,
  CharacterCard,
  CliAuthProvider,
  CreateProjectRequest,
  DeAiOptions,
  DeconstructRequest,
  ExportFileRequest,
  FanqieBatchRequest,
  FanqieFetchRequest,
  ForeshadowItem,
  FusionRecommendRequest,
  FusionRequest,
  NovelProject,
  OpenReaderRequest,
  ReaderBounds,
  TitleGenerateRequest,
  TitleReplaceRequest,
} from '../shared/types';

const desktopApi: DesktopApi = {
  loadWorkspace: () => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_LOAD),
  updateProject: (patch: Partial<NovelProject>) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_UPDATE, patch),
  createProject: (req: CreateProjectRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CREATE, req),
  switchProject: (projectId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_SWITCH, projectId),
  deleteProject: (projectId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_DELETE, projectId),
  saveChapters: (chapters: ChapterItem[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.CHAPTERS_SAVE, chapters),
  saveCharacters: (characters: CharacterCard[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.CHARACTERS_SAVE, characters),
  saveForeshadows: (foreshadows: ForeshadowItem[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.FORESHADOWS_SAVE, foreshadows),
  generateChapterText: (req: ChapterGenerateRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.WRITER_GENERATE, req),
  scanBookAiHealth: (customCliches?: string[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.WRITER_SCAN_BOOK_AI, customCliches),
  generateTitles: (req: TitleGenerateRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.TITLE_GENERATE, req),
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
  generateFusion: (req: FusionRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.FUSION_GENERATE, req),
  detectAiFlavor: (text: string, customCliches?: string[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.DEAI_DETECT, text, customCliches),
  rewriteDeAi: (text: string, options: DeAiOptions) =>
    ipcRenderer.invoke(IPC_CHANNELS.DEAI_REWRITE, text, options),
  saveSettings: (settings: AppSettings) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE, settings),
  testLlmConnection: (settings: AppSettings) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_TEST_LLM, settings),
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
};

contextBridge.exposeInMainWorld('desktopApi', desktopApi);
