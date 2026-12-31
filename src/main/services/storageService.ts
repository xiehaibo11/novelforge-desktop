import * as path from '../platform/path';
import type {
  AppSettings,
  ChapterItem,
  CharacterCard,
  CreateProjectRequest,
  DeconstructedBook,
  DramaEpisode,
  ForeshadowItem,
  FusionBlueprint,
  LaunchFromBlueprintRequest,
  NovelProject,
  ProjectChatSession,
  ProjectCreationMode,
  ProjectPatch,
  StoryLedger,
  WorkspaceState,
} from '../../shared/types';
import type { SecretCipher, StorageContext } from './storage/types';
import { loadFusionHistory } from './storage/loaders';
import { loadWorkspace } from './storage/workspace';
import { backupData } from './storage/backup';
import {
  createProject,
  deleteProject,
  getActiveProjectId,
  resetProjectMemory,
  switchProject,
  updateProject,
} from './storage/projectOps';
import {
  getActiveChapters,
  getActiveProjectAndChapters,
  getDramaEpisodes,
  saveChapters,
  saveCharacters,
  saveDramaEpisodes,
  saveForeshadows,
  saveStoryLedger,
  updateChapter,
  upsertDramaEpisode,
} from './storage/assetOps';
import {
  addDeconstructedBook,
  addFusionBlueprint,
  clearDeconstructedBooks,
  clearFusionHistory,
  getDeconstructedBooks,
  getKnownLocalTitles,
  getSettings,
  removeDeconstructedBook,
  removeFusionBlueprint,
  replaceBlueprintTitleIdea,
  saveSettings,
} from './storage/libraryOps';
import { launchFromBlueprint } from './storage/launchFromBlueprint';
import {
  clearProjectChatSession,
  loadProjectChatSession,
  saveProjectChatSession,
  updateProjectChatPrefs,
  type ProjectChatPrefsPatch,
} from './storage/projectChatOps';

export type { SecretCipher } from './storage/types';
export { writeJsonAtomic } from './storage/envelope';

export class StorageService {
  private readonly ctx: StorageContext;
  private writeQueue: Promise<void> = Promise.resolve();

  public constructor(dataDir: string, secretCipher?: SecretCipher) {
    this.ctx = { dataDir: path.resolve(dataDir), secretCipher };
  }

  public getDataDir(): string {
    return this.ctx.dataDir;
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.writeQueue.then(task, task);
    this.writeQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  /** 排在读写队列里，抄到的是一套完整的存档 */
  public async backupData(): Promise<string | null> {
    return this.enqueue(() => backupData(this.ctx));
  }

  public async loadWorkspace(): Promise<WorkspaceState> {
    return this.enqueue(() => loadWorkspace(this.ctx));
  }

  public async updateProject(patch: ProjectPatch, projectId?: string): Promise<NovelProject> {
    return this.enqueue(() => updateProject(this.ctx, patch, projectId));
  }

  public async createProject(req: CreateProjectRequest): Promise<WorkspaceState> {
    return this.enqueue(() => createProject(this.ctx, req));
  }

  public async switchProject(projectId: string): Promise<WorkspaceState> {
    return this.enqueue(() => switchProject(this.ctx, projectId));
  }

  public async deleteProject(projectId: string): Promise<WorkspaceState> {
    return this.enqueue(() => deleteProject(this.ctx, projectId));
  }

  public async getActiveProjectId(): Promise<string> {
    return this.enqueue(() => getActiveProjectId(this.ctx));
  }

  public async getActiveChapters(projectId?: string): Promise<ChapterItem[]> {
    return this.enqueue(() => getActiveChapters(this.ctx, projectId));
  }

  public async getActiveProjectAndChapters(projectId?: string): Promise<{
    project: NovelProject;
    chapters: ChapterItem[];
  }> {
    return this.enqueue(() => getActiveProjectAndChapters(this.ctx, projectId));
  }

  public async saveChapters(chapters: ChapterItem[], projectId?: string): Promise<ChapterItem[]> {
    return this.enqueue(() => saveChapters(this.ctx, chapters, projectId));
  }

  public async updateChapter(
    projectId: string,
    chapterId: string,
    patch: (prev: ChapterItem) => Partial<ChapterItem>,
  ): Promise<ChapterItem | null> {
    return this.enqueue(() => updateChapter(this.ctx, projectId, chapterId, patch));
  }

  public async saveCharacters(characters: CharacterCard[], projectId?: string): Promise<CharacterCard[]> {
    return this.enqueue(() => saveCharacters(this.ctx, characters, projectId));
  }

  public async saveForeshadows(foreshadows: ForeshadowItem[], projectId?: string): Promise<ForeshadowItem[]> {
    return this.enqueue(() => saveForeshadows(this.ctx, foreshadows, projectId));
  }

  public async saveStoryLedger(ledger: StoryLedger, projectId?: string): Promise<StoryLedger> {
    return this.enqueue(() => saveStoryLedger(this.ctx, ledger, projectId));
  }

  public async getDramaEpisodes(projectId?: string): Promise<DramaEpisode[]> {
    return this.enqueue(() => getDramaEpisodes(this.ctx, projectId));
  }

  public async saveDramaEpisodes(episodes: DramaEpisode[], projectId?: string): Promise<DramaEpisode[]> {
    return this.enqueue(() => saveDramaEpisodes(this.ctx, episodes, projectId));
  }

  public async upsertDramaEpisode(episode: DramaEpisode): Promise<DramaEpisode[]> {
    return this.enqueue(() => upsertDramaEpisode(this.ctx, episode));
  }

  public async getSettings(): Promise<AppSettings> {
    return this.enqueue(() => getSettings(this.ctx));
  }

  public async saveSettings(settings: AppSettings): Promise<AppSettings> {
    return this.enqueue(() => saveSettings(this.ctx, settings));
  }

  public async getDeconstructedBooks(): Promise<DeconstructedBook[]> {
    return this.enqueue(() => getDeconstructedBooks(this.ctx));
  }

  public async addDeconstructedBook(book: DeconstructedBook): Promise<DeconstructedBook[]> {
    return this.enqueue(() => addDeconstructedBook(this.ctx, book));
  }

  public async removeDeconstructedBook(id: string): Promise<DeconstructedBook[]> {
    return this.enqueue(() => removeDeconstructedBook(this.ctx, id));
  }

  public async clearDeconstructedBooks(): Promise<DeconstructedBook[]> {
    return this.enqueue(() => clearDeconstructedBooks(this.ctx));
  }

  public async getFusionBlueprint(id: string): Promise<FusionBlueprint | undefined> {
    return this.enqueue(async () => (await loadFusionHistory(this.ctx)).find((bp) => bp.id === id));
  }

  public async addFusionBlueprint(blueprint: FusionBlueprint): Promise<FusionBlueprint[]> {
    return this.enqueue(() => addFusionBlueprint(this.ctx, blueprint));
  }

  public async removeFusionBlueprint(id: string): Promise<FusionBlueprint[]> {
    return this.enqueue(() => removeFusionBlueprint(this.ctx, id));
  }

  public async clearFusionHistory(): Promise<FusionBlueprint[]> {
    return this.enqueue(() => clearFusionHistory(this.ctx));
  }

  public async resetProjectMemory(projectId?: string): Promise<WorkspaceState> {
    return this.enqueue(() => resetProjectMemory(this.ctx, projectId));
  }

  public async replaceBlueprintTitleIdea(
    blueprintId: string,
    targetIdeaId: string,
    nextIdea: FusionBlueprint['recommendedTitles'][number],
  ): Promise<FusionBlueprint | null> {
    return this.enqueue(() => replaceBlueprintTitleIdea(this.ctx, blueprintId, targetIdeaId, nextIdea));
  }

  public async getKnownLocalTitles(includeActiveProject = false): Promise<
    Array<{ title: string; category?: string; author?: string; label: string }>
  > {
    return this.enqueue(() => getKnownLocalTitles(this.ctx, includeActiveProject));
  }

  public async launchFromBlueprint(req: LaunchFromBlueprintRequest): Promise<WorkspaceState> {
    return this.enqueue(() => launchFromBlueprint(this.ctx, req));
  }

  public async loadProjectChatSession(projectId: string): Promise<ProjectChatSession> {
    return this.enqueue(() => loadProjectChatSession(this.ctx, projectId));
  }

  public async saveProjectChatSession(session: ProjectChatSession): Promise<ProjectChatSession> {
    return this.enqueue(() => saveProjectChatSession(this.ctx, session));
  }

  public async clearProjectChatSession(
    projectId: string,
    creationMode?: ProjectCreationMode,
  ): Promise<ProjectChatSession> {
    return this.enqueue(() => clearProjectChatSession(this.ctx, projectId, creationMode));
  }

  public async updateProjectChatPrefs(
    projectId: string,
    patch: ProjectChatPrefsPatch,
  ): Promise<ProjectChatSession> {
    return this.enqueue(() => updateProjectChatPrefs(this.ctx, projectId, patch));
  }
}
