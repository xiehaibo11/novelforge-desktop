import { useMemo } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { Result } from '@shared/types';

function notElectronResult<T>(): Promise<Result<T>> {
  return Promise.resolve({
    ok: false,
    error: {
      code: 'NOT_ELECTRON',
      message: '请在 Electron 桌面端窗口中运行此功能',
    },
  });
}

const FALLBACK_DESKTOP_API: DesktopApi = {
  loadWorkspace: () => notElectronResult(),
  updateProject: () => notElectronResult(),
  createProject: () => notElectronResult(),
  switchProject: () => notElectronResult(),
  deleteProject: () => notElectronResult(),
  saveChapters: () => notElectronResult(),
  saveCharacters: () => notElectronResult(),
  saveForeshadows: () => notElectronResult(),
  saveStoryLedger: () => notElectronResult(),
  generateChapterText: () => notElectronResult(),
  onWriterProgress: () => () => undefined,
  stopWriting: () => notElectronResult(),
  planChapterSceneBeats: () => notElectronResult(),
  reviewChapter: () => notElectronResult(),
  reviseChapterByReview: () => notElectronResult(),
  extractChapterLedger: () => notElectronResult(),
  launchFromBlueprint: () => notElectronResult(),
  resetProjectMemory: () => notElectronResult(),
  generateNextChapterOutline: () => notElectronResult(),
  checkTitlesUniqueness: () => notElectronResult(),
  replaceDuplicateTitle: () => notElectronResult(),
  fetchFanqieRanking: () => notElectronResult(),
  batchFetchFanqie: () => notElectronResult(),
  fetchFanqieDirectory: () => notElectronResult(),
  getFanqieAuthStatus: () => notElectronResult(),
  logoutFanqieAuth: () => notElectronResult(),
  recommendFusionCompanions: () => notElectronResult(),
  deconstructBook: () => notElectronResult(),
  removeDeconstructedBook: () => notElectronResult(),
  clearDeconstructedBooks: () => notElectronResult(),
  generateFusion: () => notElectronResult(),
  removeFusionBlueprint: () => notElectronResult(),
  clearFusionHistory: () => notElectronResult(),
  detectAiFlavor: () => notElectronResult(),
  rewriteDeAi: () => notElectronResult(),
  polishChapter: () => notElectronResult(),
  swapPolishedChapter: () => notElectronResult(),
  saveSettings: () => notElectronResult(),
  testLlmConnection: () => notElectronResult(),
  listLlmModels: () => notElectronResult(),
  getCliProviderAuthStatus: () => notElectronResult(),
  loginCliProvider: () => notElectronResult(),
  logoutCliProvider: () => notElectronResult(),
  importTextFile: () => notElectronResult(),
  exportTextFile: () => notElectronResult(),
  openDataDir: () => notElectronResult(),
  openExternalUrl: () => notElectronResult(),
  openInAppReader: () => notElectronResult(),
  resizeInAppReader: () => notElectronResult(),
  reloadInAppReader: () => notElectronResult(),
  closeInAppReader: () => notElectronResult(),
  testPublishConnector: () => notElectronResult(),
  publishChapters: () => notElectronResult(),
  checkPublishQuality: () => notElectronResult(),
  exportPublishBundle: () => notElectronResult(),
  openCreatorPortal: () => notElectronResult(),
  resizeCreatorPortal: () => notElectronResult(),
  reloadCreatorPortal: () => notElectronResult(),
  closeCreatorPortal: () => notElectronResult(),
  getCreatorPortalAuthStatus: () => notElectronResult(),
  getAllCreatorPortalAuthStatuses: () => notElectronResult(),
  logoutCreatorPortal: () => notElectronResult(),
  checkComfyUiHealth: () => notElectronResult(),
  generateDramaStoryboard: () => notElectronResult(),
  saveDramaEpisodes: () => notElectronResult(),
  renderDramaShot: () => notElectronResult(),
  composeDramaEpisode: () => notElectronResult(),
  runDramaOneClick: () => notElectronResult(),
  cancelVideoJob: () => notElectronResult(),
  onVideoProgress: () => () => undefined,
  openVideoOutputDir: () => notElectronResult(),
  importComfyWorkflowJson: () => notElectronResult(),
  launchLocalComfyUi: () => notElectronResult(),
  loadProjectChatSession: () => notElectronResult(),
  clearProjectChatSession: () => notElectronResult(),
  updateProjectChatPrefs: () => notElectronResult(),
  sendProjectChatMessage: () => notElectronResult(),
  abortProjectChatMessage: () => notElectronResult(),
  onProjectChatStream: () => () => undefined,
  applyProjectProposal: () => notElectronResult(),
  extractCustomSkillFromNotes: () => notElectronResult(),
};

export function getDesktopApi(): DesktopApi {
  if (typeof window !== 'undefined' && window.desktopApi) {
    return window.desktopApi;
  }
  return FALLBACK_DESKTOP_API;
}

export function useDesktopApi(): { api: DesktopApi; isElectron: boolean } {
  return useMemo(() => {
    const isElectron = typeof window !== 'undefined' && Boolean(window.desktopApi);
    return {
      api: getDesktopApi(),
      isElectron,
    };
  }, []);
}
