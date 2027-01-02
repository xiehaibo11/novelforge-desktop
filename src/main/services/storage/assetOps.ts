import type {
  ChapterItem,
  CharacterCard,
  DramaEpisode,
  ForeshadowItem,
  NovelProject,
  StoryLedger,
} from '../../../shared/types';
import { invalidateInheritedSummary, reconcileChapterEvents } from '../../../shared/chapterMemory';
import type { StorageContext } from './types';
import {
  assetsFileName,
  normalizeChapterItem,
  normalizeCharacterCard,
  normalizeForeshadowItem,
} from './normalizers';
import { normalizeStoryLedger } from './storyLedgerNormalizers';
import { normalizeDramaEpisode } from './dramaNormalizers';
import { writeEnvelope } from './envelope';
import { loadOrSeedProjectAssets, loadOrSeedProjectRegistry } from './loaders';
import { resolveProjectFromRegistry } from './workspace';

export const MISSING_PROJECT_MESSAGE = '目标作品不存在（可能已被删除），本次修改未写入';

function normalizeChapterList(chapters: readonly ChapterItem[]): ChapterItem[] {
  return chapters
    .map((ch, idx) => normalizeChapterItem(ch, idx + 1))
    .filter((ch): ch is ChapterItem => ch !== null)
    .map((ch, idx) => ({ ...ch, chapterNo: idx + 1 }));
}

export async function getActiveChapters(ctx: StorageContext, projectId?: string): Promise<ChapterItem[]> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const target = resolveProjectFromRegistry(registry, projectId);
  if (!target) {
    return [];
  }
  const assets = await loadOrSeedProjectAssets(ctx, target);
  return assets.chapters;
}

export async function getActiveProjectAndChapters(ctx: StorageContext, projectId?: string): Promise<{
  project: NovelProject;
  chapters: ChapterItem[];
}> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const target = resolveProjectFromRegistry(registry, projectId);
  if (!target) throw new Error(MISSING_PROJECT_MESSAGE);
  const assets = await loadOrSeedProjectAssets(ctx, target);
  return { project: target, chapters: assets.chapters };
}

/** 正文改过之后，按旧正文打的 AI 味分数作废（同时存了新分数的除外） */
function dropStaleAiScore(prev: ChapterItem | undefined, next: ChapterItem): ChapterItem {
  if (!prev || next.aiScore === undefined || next.aiScore !== prev.aiScore || next.content === prev.content) return next;
  const { aiScore: _stale, ...rest } = next;
  return rest;
}

/** 正文没变、只动了别的（记账、标记发布）：精修时间跟着走，仍算精修过，免得下次重修把原文底稿顶掉 */
function keepPolishedMark(prev: ChapterItem | undefined, next: ChapterItem): ChapterItem {
  if (!prev || !next.otherVersion || next.content !== prev.content || prev.otherVersion?.polishedAt !== prev.updatedAt) return next;
  return { ...next, otherVersion: { ...next.otherVersion, polishedAt: next.updatedAt } };
}

export async function saveChapters(ctx: StorageContext, chapters: ChapterItem[], projectId?: string): Promise<ChapterItem[]> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const target = resolveProjectFromRegistry(registry, projectId);
  if (!target) {
    throw new Error(MISSING_PROJECT_MESSAGE);
  }
  const assets = await loadOrSeedProjectAssets(ctx, target);
  const prevById = new Map(assets.chapters.map((c) => [c.id, c]));
  const normalized = normalizeChapterList(chapters).map((c) => {
    const prev = prevById.get(c.id);
    return invalidateInheritedSummary(prev, keepPolishedMark(prev, dropStaleAiScore(prev, c)));
  });
  await writeEnvelope(ctx, 
    assetsFileName(target.id),
    { ...assets, chapters: normalized, storyLedger: reconcileChapterEvents(assets.storyLedger, assets.chapters, normalized) },
    true,
  );
  return normalized;
}

/** 在同一次入队内完成读-改-写（B11）；章节不存在时不写入并返回 null */
export async function updateChapter(
  ctx: StorageContext,
  projectId: string,
  chapterId: string,
  patch: (prev: ChapterItem) => Partial<ChapterItem>,
): Promise<ChapterItem | null> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const target = resolveProjectFromRegistry(registry, projectId);
  if (!target) {
    throw new Error(MISSING_PROJECT_MESSAGE);
  }
  const assets = await loadOrSeedProjectAssets(ctx, target);
  const idx = assets.chapters.findIndex((c) => c.id === chapterId);
  if (idx === -1) {
    return null;
  }
  const prev = assets.chapters[idx];
  const change = patch(prev);
  const merged = invalidateInheritedSummary(prev, { ...prev, ...change });
  // 改动里自带分数的，分数就是按新正文打的，哪怕碰巧和旧分一样
  const updated = keepPolishedMark(prev, 'aiScore' in change ? merged : dropStaleAiScore(prev, merged));
  const next = assets.chapters.map((c, i) => (i === idx ? updated : c));
  const normalized = normalizeChapterList(next);
  const storyLedger = reconcileChapterEvents(assets.storyLedger, assets.chapters, normalized);
  await writeEnvelope(ctx, assetsFileName(target.id), { ...assets, chapters: normalized, storyLedger }, true);
  return normalized.find((c) => c.id === chapterId) ?? null;
}

export async function saveCharacters(ctx: StorageContext, characters: CharacterCard[], projectId?: string): Promise<CharacterCard[]> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const target = resolveProjectFromRegistry(registry, projectId);
  if (!target) {
    throw new Error(MISSING_PROJECT_MESSAGE);
  }
  const assets = await loadOrSeedProjectAssets(ctx, target);
  const normalized = characters
    .map((c) => normalizeCharacterCard(c))
    .filter((c): c is CharacterCard => c !== null);
  await writeEnvelope(ctx, 
    assetsFileName(target.id),
    { ...assets, characters: normalized },
    true,
  );
  return normalized;
}

export async function saveForeshadows(ctx: StorageContext, foreshadows: ForeshadowItem[], projectId?: string): Promise<ForeshadowItem[]> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const target = resolveProjectFromRegistry(registry, projectId);
  if (!target) {
    throw new Error(MISSING_PROJECT_MESSAGE);
  }
  const assets = await loadOrSeedProjectAssets(ctx, target);
  const normalized = foreshadows
    .map((f) => normalizeForeshadowItem(f))
    .filter((f): f is ForeshadowItem => f !== null);
  await writeEnvelope(ctx, 
    assetsFileName(target.id),
    { ...assets, foreshadows: normalized },
    true,
  );
  return normalized;
}

export async function saveStoryLedger(ctx: StorageContext, ledger: StoryLedger, projectId?: string): Promise<StoryLedger> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const target = resolveProjectFromRegistry(registry, projectId);
  if (!target) {
    throw new Error(MISSING_PROJECT_MESSAGE);
  }
  const assets = await loadOrSeedProjectAssets(ctx, target);
  const normalized: StoryLedger = {
    ...normalizeStoryLedger(ledger),
    updatedAt: new Date().toISOString(),
  };
  await writeEnvelope(ctx, 
    assetsFileName(target.id),
    { ...assets, storyLedger: normalized },
    true,
  );
  return normalized;
}

export async function getDramaEpisodes(ctx: StorageContext, projectId?: string): Promise<DramaEpisode[]> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const target = resolveProjectFromRegistry(registry, projectId);
  if (!target) {
    return [];
  }
  const assets = await loadOrSeedProjectAssets(ctx, target);
  return assets.dramaEpisodes ?? [];
}

export async function saveDramaEpisodes(ctx: StorageContext, episodes: DramaEpisode[], projectId?: string): Promise<DramaEpisode[]> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const target = resolveProjectFromRegistry(registry, projectId);
  if (!target) {
    throw new Error(MISSING_PROJECT_MESSAGE);
  }
  const assets = await loadOrSeedProjectAssets(ctx, target);
  // 分集带有其他书的 projectId 时丢弃，防止切书后把 A 的分集写进 B（E2）
  const normalized = episodes
    .filter((ep) => typeof ep.projectId !== 'string' || ep.projectId.trim() === '' || ep.projectId.trim() === target.id)
    .map((ep) => normalizeDramaEpisode(ep, target.id))
    .filter((ep): ep is DramaEpisode => ep !== null);
  await writeEnvelope(ctx, 
    assetsFileName(target.id),
    { ...assets, dramaEpisodes: normalized },
    true,
  );
  return normalized;
}

export async function upsertDramaEpisode(ctx: StorageContext, episode: DramaEpisode): Promise<DramaEpisode[]> {
  const registry = await loadOrSeedProjectRegistry(ctx);
  const target = resolveProjectFromRegistry(registry, episode.projectId);
  if (!target) {
    throw new Error(MISSING_PROJECT_MESSAGE);
  }
  const assets = await loadOrSeedProjectAssets(ctx, target);
  const normalized = normalizeDramaEpisode(episode, target.id);
  if (!normalized) {
    return assets.dramaEpisodes ?? [];
  }
  const existing = (assets.dramaEpisodes ?? []).filter((ep) => ep.id !== normalized.id);
  const next = [normalized, ...existing];
  await writeEnvelope(ctx, 
    assetsFileName(target.id),
    { ...assets, dramaEpisodes: next },
    true,
  );
  return next;
}
