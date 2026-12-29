import { withShortNames } from '../fusion/legacyTitles';
import fs from 'node:fs/promises';
import type { NovelProject, ProjectSummary, WorkspaceState } from '../../../shared/types';
import type { ProjectRegistryData, StorageContext } from './types';
import {
  countNonWhitespaceChars,
  loadFusionHistory,
  loadOrSeedDeconstructedBooks,
  loadOrSeedProjectAssets,
  loadOrSeedProjectRegistry,
  readOrSeedSettings,
} from './loaders';

export async function buildProjectSummaries(ctx: StorageContext, projects: readonly NovelProject[]): Promise<ProjectSummary[]> {
  return Promise.all(
    projects.map(async (proj) => {
      const assets = await loadOrSeedProjectAssets(ctx, proj);
      const totalWordCount = assets.chapters.reduce(
        (sum, ch) => sum + countNonWhitespaceChars(ch.content),
        0,
      );
      return {
        id: proj.id,
        title: proj.title,
        subtitle: proj.subtitle,
        targetPlatform: proj.targetPlatform,
        chapterCount: assets.chapters.length,
        totalWordCount,
        updatedAt: proj.updatedAt,
      };
    }),
  );
}

export async function assembleWorkspaceState(ctx: StorageContext): Promise<WorkspaceState> {
  await fs.mkdir(ctx.dataDir, { recursive: true });
  const [registry, settings, deconstructedBooks, fusionHistory] = await Promise.all([
    loadOrSeedProjectRegistry(ctx),
    readOrSeedSettings(ctx),
    loadOrSeedDeconstructedBooks(ctx),
    loadFusionHistory(ctx),
  ]);

  const activeProject =
    registry.projects.find((p) => p.id === registry.activeProjectId) ?? registry.projects[0];
  const [assets, projectSummaries] = await Promise.all([
    loadOrSeedProjectAssets(ctx, activeProject),
    buildProjectSummaries(ctx, registry.projects),
  ]);

  return {
    project: activeProject,
    projects: projectSummaries,
    chapters: assets.chapters,
    characters: assets.characters,
    foreshadows: assets.foreshadows,
    storyLedger: assets.storyLedger,
    deconstructedBooks,
    fusionHistory: fusionHistory.map(withShortNames),
    dramaEpisodes: assets.dramaEpisodes ?? [],
    settings,
    dataDir: ctx.dataDir,
  };
}

export async function loadWorkspace(ctx: StorageContext): Promise<WorkspaceState> {
  return assembleWorkspaceState(ctx);
}

export function resolveProjectFromRegistry(
  registry: ProjectRegistryData,
  projectId?: string,
): NovelProject | null {
  if (projectId && projectId.trim().length > 0) {
    return registry.projects.find((p) => p.id === projectId.trim()) ?? null;
  }
  return registry.projects.find((p) => p.id === registry.activeProjectId) ?? registry.projects[0] ?? null;
}
