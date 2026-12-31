import { getPlatform } from '../../platform';
import type {
  AppSettings,
  ChapterItem,
  CharacterCard,
  DeconstructedBook,
  DramaEpisode,
  ForeshadowItem,
  FusionBlueprint,
  NovelProject,
} from '../../../shared/types';
import { MAX_FUSION_HISTORY } from './types';
import type { ProjectAssetsData, ProjectRegistryData, StorageContext } from './types';
import { isRecord } from './guards';
import {
  buildStarterAssets,
  cloneDefaultProject,
  cloneDefaultSettings,
  cloneStarterBooks,
} from './defaults';
import { toPersistedSettings } from './secrets';
import { normalizeSettings } from './settingsNormalizers';
import {
  assetsFileName,
  normalizeChapterItem,
  normalizeCharacterCard,
  normalizeForeshadowItem,
  normalizeProject,
} from './normalizers';
import { normalizeStoryLedger } from './storyLedgerNormalizers';
import { normalizeDramaEpisode } from './dramaNormalizers';
import { readEnvelope, writeEnvelope } from './envelope';
import { buildDefaultLedgerForProject } from './blueprintLedger';

export function countNonWhitespaceChars(text: string): number {
  return text.replace(/\s+/g, '').length;
}

export async function loadOrSeedProject(ctx: StorageContext): Promise<NovelProject> {
  const existing = await readEnvelope<unknown>(ctx, 'project.json');
  if (existing) {
    return normalizeProject(existing.data);
  }
  const seeded = cloneDefaultProject();
  await writeEnvelope(ctx, 'project.json', seeded);
  return seeded;
}

export async function loadOrSeedDeconstructedBooks(ctx: StorageContext): Promise<DeconstructedBook[]> {
  const existing = await readEnvelope<unknown>(ctx, 'deconstructed-books.json');
  if (existing && Array.isArray(existing.data)) {
    const books = existing.data.filter((item: unknown): item is DeconstructedBook => isRecord(item) && typeof item.id === 'string' && typeof item.title === 'string');
    if (books.length > 0 || existing.seeded === true) {
      return books;
    }
  }
  const starters = cloneStarterBooks();
  await writeEnvelope(ctx, 'deconstructed-books.json', starters, true);
  return starters;
}

export async function loadFusionHistory(ctx: StorageContext): Promise<FusionBlueprint[]> {
  const existing = await readEnvelope<unknown>(ctx, 'fusion-history.json');
  if (existing && Array.isArray(existing.data)) {
    return existing.data
      .filter((item: unknown): item is FusionBlueprint => isRecord(item) && typeof item.id === 'string' && typeof item.logline === 'string')
      .slice(0, MAX_FUSION_HISTORY);
  }
  return [];
}

/** 扫描 project-assets-*.json，为注册表里缺失的书补回条目（书名等元数据已丢失，仅保留章节等资产） */
async function recoverProjectsFromAssets(ctx: StorageContext, known: readonly NovelProject[]): Promise<NovelProject[]> {
  const names = await getPlatform().fs.readDir(ctx.dataDir).catch((): string[] => []);
  const seenIds = new Set(known.map((p) => p.id));
  const recovered: NovelProject[] = [];
  for (const name of names) {
    const match = /^project-assets-([A-Za-z0-9_-]+)\.json$/.exec(name);
    if (!match || seenIds.has(match[1])) {
      continue;
    }
    seenIds.add(match[1]);
    recovered.push(normalizeProject({ id: match[1], title: '《已恢复的作品》', updatedAt: new Date().toISOString() }));
  }
  return [...known, ...recovered];
}

export async function loadOrSeedProjectRegistry(ctx: StorageContext): Promise<ProjectRegistryData> {
  const existing = await readEnvelope<unknown>(ctx, 'projects.json');
  if (existing && isRecord(existing.data)) {
    const rawData = existing.data;
    if (Array.isArray(rawData.projects)) {
      // 无合法 id 的条目直接丢弃，不能回退成默认 id（否则多本书共享同一份 assets）
      const normalizedProjects = rawData.projects
        .filter((item: unknown) => isRecord(item) && typeof item.id === 'string' && item.id.trim().length > 0)
        .map((item: unknown) => normalizeProject(item));
      if (normalizedProjects.length > 0) {
        const candidateActiveId =
          typeof rawData.activeProjectId === 'string' ? rawData.activeProjectId : '';
        const activeId =
          candidateActiveId.length > 0 &&
          normalizedProjects.some((p) => p.id === candidateActiveId)
            ? candidateActiveId
            : normalizedProjects[0].id;
        return { activeProjectId: activeId, projects: normalizedProjects };
      }
    }
  }

  const legacyProject = await loadOrSeedProject(ctx);
  const seededRegistry: ProjectRegistryData = {
    activeProjectId: legacyProject.id,
    projects: await recoverProjectsFromAssets(ctx, [legacyProject]),
  };
  await writeEnvelope(ctx, 'projects.json', seededRegistry);
  return seededRegistry;
}

export async function loadOrSeedProjectAssets(ctx: StorageContext, project: NovelProject): Promise<ProjectAssetsData> {
  const fileName = assetsFileName(project.id);
  const existing = await readEnvelope<unknown>(ctx, fileName);
  if (existing && isRecord(existing.data)) {
    const rawChapters = Array.isArray(existing.data.chapters) ? existing.data.chapters : [];
    const rawCharacters = Array.isArray(existing.data.characters) ? existing.data.characters : [];
    const rawForeshadows = Array.isArray(existing.data.foreshadows) ? existing.data.foreshadows : [];
    const chapters = rawChapters
      .map((item, idx) => normalizeChapterItem(item, idx + 1))
      .filter((item): item is ChapterItem => item !== null)
      .map((item, idx) => ({ ...item, chapterNo: idx + 1 }));
    const characters = rawCharacters
      .map((item) => normalizeCharacterCard(item))
      .filter((item): item is CharacterCard => item !== null);
    const foreshadows = rawForeshadows
      .map((item) => normalizeForeshadowItem(item))
      .filter((item): item is ForeshadowItem => item !== null);
    const storyLedger = existing.data.storyLedger
      ? normalizeStoryLedger(existing.data.storyLedger)
      : buildDefaultLedgerForProject(project, chapters);
    const dramaEpisodes = Array.isArray(existing.data.dramaEpisodes)
      ? existing.data.dramaEpisodes
          .map((ep) => normalizeDramaEpisode(ep, project.id))
          .filter((ep): ep is DramaEpisode => ep !== null)
      : [];
    return { chapters, characters, foreshadows, storyLedger, dramaEpisodes };
  }
  const seeded = buildStarterAssets(project);
  await writeEnvelope(ctx, fileName, seeded, true);
  return seeded;
}

export async function readOrSeedSettings(ctx: StorageContext): Promise<AppSettings> {
  const existing = await readEnvelope<unknown>(ctx, 'settings.json');
  if (existing) {
    const normalized = await normalizeSettings(existing.data, ctx.secretCipher);
    // 若磁盘上仍为旧版明文密钥（LLM 或发布接口）且当前支持 safeStorage，自动平滑迁移加密落盘
    const rawData = isRecord(existing.data) ? existing.data : null;
    const rawLlm = rawData && isRecord(rawData.llm) ? rawData.llm : null;
    const rawPub = rawData && isRecord(rawData.publishing) ? rawData.publishing : null;
    const hasPlainLlmSecret =
      typeof rawLlm?.apiKey === 'string' && rawLlm.apiKey.trim().length > 0;
    const hasPlainPubSecret =
      (typeof rawPub?.webhookToken === 'string' && rawPub.webhookToken.trim().length > 0) ||
      (typeof rawPub?.wpAppPassword === 'string' && rawPub.wpAppPassword.trim().length > 0) ||
      (typeof rawPub?.githubToken === 'string' && rawPub.githubToken.trim().length > 0);
    if ((hasPlainLlmSecret || hasPlainPubSecret) && (await ctx.secretCipher?.isAvailable())) {
      await writeEnvelope(ctx, 'settings.json', (await toPersistedSettings(ctx, normalized)).persisted);
    }
    return normalized;
  }
  const defaults = cloneDefaultSettings();
  await writeEnvelope(ctx, 'settings.json', (await toPersistedSettings(ctx, defaults)).persisted);
  return defaults;
}
