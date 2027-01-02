import { useMemo } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { Result } from '@shared/types';

function missingDesktopApi<T>(): Promise<Result<T>> {
  return Promise.resolve({
    ok: false,
    error: {
      code: 'NOT_ELECTRON',
      message: '请在穿书热更工坊的 Tauri 桌面端中运行此功能',
    },
  });
}

const FALLBACK_DESKTOP_API: DesktopApi = {
  loadWorkspace: () => missingDesktopApi(),
  updateProject: () => missingDesktopApi(),
  createProject: () => missingDesktopApi(),
  switchProject: () => missingDesktopApi(),
  deleteProject: () => missingDesktopApi(),
  saveChapters: () => missingDesktopApi(),
  saveCharacters: () => missingDesktopApi(),
  saveForeshadows: () => missingDesktopApi(),
  saveStoryLedger: () => missingDesktopApi(),
  generateChapterText: () => missingDesktopApi(),
  onWriterProgress: () => () => undefined,
  stopWriting: () => missingDesktopApi(),
  planChapterSceneBeats: () => missingDesktopApi(),
  reviewChapter: () => missingDesktopApi(),
  reviseChapterByReview: () => missingDesktopApi(),
  extractChapterLedger: () => missingDesktopApi(),
  launchFromBlueprint: () => missingDesktopApi(),
  resetProjectMemory: () => missingDesktopApi(),
  generateNextChapterOutline: () => missingDesktopApi(),
  checkTitlesUniqueness: () => missingDesktopApi(),
  replaceDuplicateTitle: () => missingDesktopApi(),
  fetchFanqieRanking: () => missingDesktopApi(),
  batchFetchFanqie: () => missingDesktopApi(),
  fetchFanqieDirectory: () => missingDesktopApi(),
  getFanqieAuthStatus: () => missingDesktopApi(),
  logoutFanqieAuth: () => missingDesktopApi(),
  recommendFusionCompanions: () => missingDesktopApi(),
  deconstructBook: () => missingDesktopApi(),
  removeDeconstructedBook: () => missingDesktopApi(),
  clearDeconstructedBooks: () => missingDesktopApi(),
  generateFusion: () => missingDesktopApi(),
  removeFusionBlueprint: () => missingDesktopApi(),
  clearFusionHistory: () => missingDesktopApi(),
  detectAiFlavor: () => missingDesktopApi(),
  rewriteDeAi: () => missingDesktopApi(),
  polishChapter: () => missingDesktopApi(),
  swapPolishedChapter: () => missingDesktopApi(),
  saveSettings: () => missingDesktopApi(),
  testLlmConnection: () => missingDesktopApi(),
  listLlmModels: () => missingDesktopApi(),
  getCliProviderAuthStatus: () => missingDesktopApi(),
  loginCliProvider: () => missingDesktopApi(),
  logoutCliProvider: () => missingDesktopApi(),
  importTextFile: () => missingDesktopApi(),
  exportTextFile: () => missingDesktopApi(),
  openDataDir: () => missingDesktopApi(),
  openExternalUrl: () => missingDesktopApi(),
  openInAppReader: () => missingDesktopApi(),
  resizeInAppReader: () => missingDesktopApi(),
  reloadInAppReader: () => missingDesktopApi(),
  closeInAppReader: () => missingDesktopApi(),
  testPublishConnector: () => missingDesktopApi(),
  publishChapters: () => missingDesktopApi(),
  checkPublishQuality: () => missingDesktopApi(),
  exportPublishBundle: () => missingDesktopApi(),
  openCreatorPortal: () => missingDesktopApi(),
  resizeCreatorPortal: () => missingDesktopApi(),
  reloadCreatorPortal: () => missingDesktopApi(),
  closeCreatorPortal: () => missingDesktopApi(),
  getCreatorPortalAuthStatus: () => missingDesktopApi(),
  getAllCreatorPortalAuthStatuses: () => missingDesktopApi(),
  logoutCreatorPortal: () => missingDesktopApi(),
  checkComfyUiHealth: () => missingDesktopApi(),
  generateDramaStoryboard: () => missingDesktopApi(),
  saveDramaEpisodes: () => missingDesktopApi(),
  renderDramaShot: () => missingDesktopApi(),
  composeDramaEpisode: () => missingDesktopApi(),
  runDramaOneClick: () => missingDesktopApi(),
  cancelVideoJob: () => missingDesktopApi(),
  onVideoProgress: () => () => undefined,
  openVideoOutputDir: () => missingDesktopApi(),
  importComfyWorkflowJson: () => missingDesktopApi(),
  launchLocalComfyUi: () => missingDesktopApi(),
  loadProjectChatSession: () => missingDesktopApi(),
  clearProjectChatSession: () => missingDesktopApi(),
  updateProjectChatPrefs: () => missingDesktopApi(),
  sendProjectChatMessage: () => missingDesktopApi(),
  abortProjectChatMessage: () => missingDesktopApi(),
  onProjectChatStream: () => () => undefined,
  applyProjectProposal: () => missingDesktopApi(),
  extractCustomSkillFromNotes: () => missingDesktopApi(),
};

export function getDesktopApi(): DesktopApi {
  if (typeof window !== 'undefined' && window.desktopApi) {
    return window.desktopApi;
  }
  return FALLBACK_DESKTOP_API;
}

export function useDesktopApi(): { api: DesktopApi; hasDesktopApi: boolean } {
  return useMemo(() => {
    const hasDesktopApi = typeof window !== 'undefined' && Boolean(window.desktopApi);
    return {
      api: getDesktopApi(),
      hasDesktopApi,
    };
  }, []);
}
