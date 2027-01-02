import { withShortNames } from '../fusion/legacyTitles';
import { getPlatform } from '../../platform';
import type { BookCounts } from '../../platform/types';
import { assetsFileName } from './normalizers';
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

function countAssets(assets: LoadedAssets): BookCounts {
  return {
    chapterCount: assets.chapters.length,
    totalWordCount: assets.chapters.reduce((sum, ch) => sum + countNonWhitespaceChars(ch.content), 0),
  };
}

export async function buildProjectSummaries(
  ctx: StorageContext,
  projects: readonly NovelProject[],
  preloaded?: ReadonlyMap<string, LoadedAssets | Promise<LoadedAssets>>,
): Promise<ProjectSummary[]> {
  const { fs, env } = getPlatform();
  const remaining = projects.filter((proj) => !preloaded?.has(proj.id));
  const counts = new Map<string, BookCounts>();
  // 原生端只读取应用当前书库。临时库、旧格式和损坏存档继续走原有加载逻辑。
  if (remaining.length && fs.readBookCounts && ctx.dataDir === env.dataDir) {
    const stats = await fs.readBookCounts(remaining.map((proj) => assetsFileName(proj.id)));
    remaining.forEach((proj, i) => {
      const value = stats[i];
      if (value) counts.set(proj.id, value);
    });
  }
  return Promise.all(projects.map(async (proj): Promise<ProjectSummary> => {
    const summary = counts.get(proj.id) ??
      countAssets(await (preloaded?.get(proj.id) ?? loadOrSeedProjectAssets(ctx, proj)));
    return {
      id: proj.id,
      title: proj.title,
      subtitle: proj.subtitle,
      targetPlatform: proj.targetPlatform,
      ...(proj.sourceBlueprintId ? { sourceBlueprintId: proj.sourceBlueprintId } : {}),
      ...summary,
      updatedAt: proj.updatedAt,
    };
  }));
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
    buildProjectSummaries(ctx, registry.projects, new Map([[activeProject.id, activeAssetsPromise]])),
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
