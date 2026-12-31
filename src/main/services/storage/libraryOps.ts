import type { AppSettings, DeconstructedBook, FusionBlueprint } from '../../../shared/types';
import { MAX_FUSION_HISTORY } from './types';
import type { StorageContext } from './types';
import { SECRET_UNAVAILABLE_MESSAGE, toPersistedSettings } from './secrets';
import { normalizeSettings } from './settingsNormalizers';
import { readEnvelope, writeEnvelope } from './envelope';
import {
  loadFusionHistory,
  loadOrSeedDeconstructedBooks,
  loadOrSeedProjectRegistry,
  readOrSeedSettings,
} from './loaders';

export async function getSettings(ctx: StorageContext): Promise<AppSettings> {
  return readOrSeedSettings(ctx);
}

export async function saveSettings(ctx: StorageContext, settings: AppSettings): Promise<AppSettings> {
  const disk = await readEnvelope<unknown>(ctx, 'settings.json');
  const diskRaw = disk?.data;
  // 渲染端未携带的 comfyui/publishing 沿用磁盘原值，不能被默认值覆盖（D1）
  const diskSettings = await normalizeSettings(diskRaw, ctx.secretCipher);
  const normalized = await normalizeSettings(
    {
      ...settings,
      publishing: settings.publishing ?? diskSettings.publishing,
      comfyui: settings.comfyui ?? diskSettings.comfyui,
      skills: settings.skills ?? diskSettings.skills,
    },
    ctx.secretCipher,
  );
  const sealed = await toPersistedSettings(ctx, normalized, diskRaw);
  await writeEnvelope(ctx, 'settings.json', sealed.persisted);
  if (sealed.blocked) {
    // 其他设置已保存，只有新密钥未落盘
    throw new Error(SECRET_UNAVAILABLE_MESSAGE);
  }
  return normalized;
}

export async function getDeconstructedBooks(ctx: StorageContext): Promise<DeconstructedBook[]> {
  return loadOrSeedDeconstructedBooks(ctx);
}

export async function addDeconstructedBook(ctx: StorageContext, book: DeconstructedBook): Promise<DeconstructedBook[]> {
  const current = await loadOrSeedDeconstructedBooks(ctx);
  const filtered = current.filter(
    (item) => item.bookId !== book.bookId && item.id !== book.id,
  );
  const next: DeconstructedBook[] = [
    {
      ...book,
      pacingBeats: [...book.pacingBeats],
      comedyAndMemeTechniques: [...book.comedyAndMemeTechniques],
      tags: [...book.tags],
    },
    ...filtered,
  ];
  await writeEnvelope(ctx, 'deconstructed-books.json', next, true);
  return next;
}

export async function removeDeconstructedBook(ctx: StorageContext, id: string): Promise<DeconstructedBook[]> {
  const current = await loadOrSeedDeconstructedBooks(ctx);
  const next = current.filter((item) => item.id !== id && item.bookId !== id);
  await writeEnvelope(ctx, 'deconstructed-books.json', next, true);
  return next;
}

export async function clearDeconstructedBooks(ctx: StorageContext): Promise<DeconstructedBook[]> {
  await writeEnvelope(ctx, 'deconstructed-books.json', [], true);
  return [];
}

export async function addFusionBlueprint(ctx: StorageContext, blueprint: FusionBlueprint): Promise<FusionBlueprint[]> {
  const current = await loadFusionHistory(ctx);
  const deduped = current.filter((item) => item.id !== blueprint.id);
  const next = [blueprint, ...deduped].slice(0, MAX_FUSION_HISTORY);
  await writeEnvelope(ctx, 'fusion-history.json', next);
  return next;
}

export async function removeFusionBlueprint(ctx: StorageContext, id: string): Promise<FusionBlueprint[]> {
  const current = await loadFusionHistory(ctx);
  const next = current.filter((item) => item.id !== id);
  await writeEnvelope(ctx, 'fusion-history.json', next);
  return next;
}

export async function clearFusionHistory(ctx: StorageContext): Promise<FusionBlueprint[]> {
  await writeEnvelope(ctx, 'fusion-history.json', []);
  return [];
}

export async function replaceBlueprintTitleIdea(
  ctx: StorageContext,
  blueprintId: string,
  targetIdeaId: string,
  nextIdea: FusionBlueprint['recommendedTitles'][number],
): Promise<FusionBlueprint | null> {
  const current = await loadFusionHistory(ctx);
  let updatedTarget: FusionBlueprint | null = null;
  const next = current.map((item) => {
    if (item.id !== blueprintId) {
      return item;
    }
    updatedTarget = {
      ...item,
      recommendedTitles: item.recommendedTitles.map((t) =>
        t.id === targetIdeaId ? { ...nextIdea, id: targetIdeaId } : t,
      ),
    };
    return updatedTarget;
  });
  if (!updatedTarget) {
    return null;
  }
  await writeEnvelope(ctx, 'fusion-history.json', next);
  return updatedTarget;
}

export async function getKnownLocalTitles(ctx: StorageContext, includeActiveProject = false): Promise<
  Array<{ title: string; category?: string; author?: string; label: string }>
> {
  const [registry, deconstructed] = await Promise.all([
    loadOrSeedProjectRegistry(ctx),
    loadOrSeedDeconstructedBooks(ctx),
  ]);
  const entries: Array<{ title: string; category?: string; author?: string; label: string }> = [];
  for (const book of deconstructed) {
    entries.push({
      title: book.title,
      category: book.category,
      author: book.author,
      label: '拆书参考库',
    });
  }
  for (const proj of registry.projects) {
    if (includeActiveProject || proj.id !== registry.activeProjectId) {
      entries.push({
        title: proj.title,
        category: proj.styles.slice(0, 2).join('/'),
        label: '本地已有作品工程',
      });
    }
  }
  return entries;
}
