import { withShortNames } from '../fusion/legacyTitles';
import { getPlatform } from '../../platform';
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

type LoadedAssets = Awaited<ReturnType<typeof loadOrSeedProjectAssets>>;

function toProjectSummary(proj: NovelProject, assets: LoadedAssets): ProjectSummary {
  const totalWordCount = assets.chapters.reduce(
    (sum, ch) => sum + countNonWhitespaceChars(ch.content),
    0,
  );
  return {
    id: proj.id,
    title: proj.title,
    subtitle: proj.subtitle,
    targetPlatform: proj.targetPlatform,
    ...(proj.sourceBlueprintId ? { sourceBlueprintId: proj.sourceBlueprintId } : {}),
    chapterCount: assets.chapters.length,
    totalWordCount,
    updatedAt: proj.updatedAt,
  };
}

export async function buildProjectSummaries(
  ctx: StorageContext,
  projects: readonly NovelProject[],
  preloaded?: ReadonlyMap<string, LoadedAssets>,
): Promise<ProjectSummary[]> {
  return Promise.all(
    projects.map(async (proj) => {
      const assets = preloaded?.get(proj.id) ?? (await loadOrSeedProjectAssets(ctx, proj));
      return toProjectSummary(proj, assets);
    }),
  );
}

export async function assembleWorkspaceState(ctx: StorageContext): Promise<WorkspaceState> {
  await getPlatform().fs.mkdir(ctx.dataDir);
  const [registry, settings, deconstructedBooks, fusionHistory] = await Promise.all([
    loadOrSeedProjectRegistry(ctx),
    readOrSeedSettings(ctx),
    loadOrSeedDeconstructedBooks(ctx),
    loadFusionHistory(ctx),
  ]);

  const activeProject =
    registry.projects.find((p) => p.id === registry.activeProjectId) ?? registry.projects[0];
  // 当前书与其余书并行读盘，但当前书本身只读、解析、初始化一次
  const activeAssetsPromise = loadOrSeedProjectAssets(ctx, activeProject);
  const [assets, projectSummaries] = await Promise.all([
    activeAssetsPromise,
    Promise.all(
      registry.projects.map(async (proj) => {
        const projAssets =
          proj.id === activeProject.id
            ? await activeAssetsPromise
            : await loadOrSeedProjectAssets(ctx, proj);
        return toProjectSummary(proj, projAssets);
      }),
    ),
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
