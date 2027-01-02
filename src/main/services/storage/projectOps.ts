import { getPlatform } from '../../platform';
import type { CreateProjectRequest, NovelProject, ProjectPatch, WorkspaceState } from '../../../shared/types';
import { createEmptyStoryLedger } from '../writerQualityHelpers';
import type { StorageContext } from './types';
import { buildStarterAssets } from './defaults';
import { assetsFileName, normalizeProject } from './normalizers';
import { projectChatFileName } from './projectChatOps';
import { filePath, writeEnvelope } from './envelope';
import { loadOrSeedProjectRegistry } from './loaders';
import { assembleWorkspaceState, resolveProjectFromRegistry } from './workspace';

export async function updateProject(
  ctx: StorageContext,
  patch: ProjectPatch,
  projectId?: string,
): Promise<NovelProject> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const active = resolveProjectFromRegistry(registry);
  const current = resolveProjectFromRegistry(registry, projectId);
  if (!current) {
    throw new Error('目标作品不存在（可能已被删除），本次修改未写入');
  }
  // 指定的是非当前书时只改注册表，不动 project.json 与 activeProjectId，避免切书竞态把 A 的修改写进 B
  const isActive = current.id === active?.id;
  const merged: NovelProject = normalizeProject({
    ...current,
    ...patch,
    id: current.id,
    styles: patch.styles ? [...patch.styles] : [...current.styles],
    updatedAt: new Date().toISOString(),
  });
  const updatedProjects = registry.projects.map((p) => (p.id === merged.id ? merged : p));
  await Promise.all([
    ...(isActive ? [writeEnvelope(ctx, 'project.json', merged)] : []),
    writeEnvelope(ctx, 'projects.json', {
      activeProjectId: isActive ? merged.id : registry.activeProjectId,
      projects: updatedProjects,
    }),
  ]);
  return merged;
}

export async function createProject(ctx: StorageContext, req: CreateProjectRequest): Promise<WorkspaceState> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const now = new Date().toISOString();
  const newProject = normalizeProject({
    id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: req.title.trim() || '《未命名新作》',
    subtitle: req.subtitle?.trim() || '番茄原创爆款新作工程',
    premise: req.premise?.trim() || '',
    goldenFinger: req.goldenFinger?.trim() || '',
    styles: req.styles && req.styles.length > 0 ? [...req.styles] : ['爽文', '反套路'],
    targetPlatform: req.targetPlatform ?? 'fanqie',
    draftText: '',
    updatedAt: now,
  });

  const nextProjects = [newProject, ...registry.projects];
  await Promise.all([
    writeEnvelope(ctx, 'project.json', newProject),
    writeEnvelope(ctx, 'projects.json', {
      activeProjectId: newProject.id,
      projects: nextProjects,
    }),
    writeEnvelope(ctx, assetsFileName(newProject.id), buildStarterAssets(newProject), true),
  ]);
  return assembleWorkspaceState(ctx);
}

export async function switchProject(ctx: StorageContext, projectId: string): Promise<WorkspaceState> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const target = registry.projects.find((p) => p.id === projectId);
  if (!target) {
    throw new Error('目标项目不存在，请刷新工作区后重试');
  }
  await Promise.all([
    writeEnvelope(ctx, 'project.json', target),
    writeEnvelope(ctx, 'projects.json', {
      activeProjectId: target.id,
      projects: registry.projects,
    }),
  ]);
  return assembleWorkspaceState(ctx);
}

export async function deleteProject(ctx: StorageContext, projectId: string): Promise<WorkspaceState> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  if (registry.projects.length <= 1) {
    throw new Error('至少需要保留 1 个创作项目，无法删除最后一个工程');
  }
  const remaining = registry.projects.filter((p) => p.id !== projectId);
  if (remaining.length === registry.projects.length) {
    throw new Error('未找到待删除的项目');
  }
  const nextActive =
    registry.activeProjectId === projectId
      ? remaining[0]
      : remaining.find((p) => p.id === registry.activeProjectId) ?? remaining[0];
  await Promise.all([
    writeEnvelope(ctx, 'project.json', nextActive),
    writeEnvelope(ctx, 'projects.json', {
      activeProjectId: nextActive.id,
      projects: remaining,
    }),
    getPlatform().fs.remove(filePath(ctx, assetsFileName(projectId))).catch(() => undefined),
    getPlatform().fs.remove(filePath(ctx, projectChatFileName(projectId))).catch(() => undefined),
  ]);
  return assembleWorkspaceState(ctx);
}

export async function getActiveProjectId(ctx: StorageContext): Promise<string> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  return registry.activeProjectId;
}

export async function resetProjectMemory(ctx: StorageContext, projectId?: string): Promise<WorkspaceState> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const target = resolveProjectFromRegistry(registry, projectId);
  if (!target) throw new Error('目标作品不存在，未清空任何作品');
  const now = new Date().toISOString();
  const clearedProject: NovelProject = {
    id: target.id,
    title: target.title,
    subtitle: '已清空旧记忆 · 可重新导入融书蓝图或自由开写',
    premise: '',
    styles: [],
    targetPlatform: target.targetPlatform,
    goldenFinger: '',
    draftText: '',
    updatedAt: now,
  };
  const updatedProjects = registry.projects.map((p) =>
    p.id === clearedProject.id ? clearedProject : p,
  );
  await Promise.all([
    writeEnvelope(ctx, 'project.json', clearedProject),
    writeEnvelope(ctx, 'projects.json', {
      activeProjectId: clearedProject.id,
      projects: updatedProjects,
    }),
    writeEnvelope(ctx, 
      assetsFileName(clearedProject.id),
      {
        chapters: [],
        characters: [],
        foreshadows: [],
        storyLedger: createEmptyStoryLedger(),
        dramaEpisodes: [],
      },
      true,
    ),
  ]);
  return assembleWorkspaceState(ctx);
}
