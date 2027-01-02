import { pickOtherVersion } from '../../../shared/chapterPolish';
import { readGate } from '../../../shared/chapterIntegrity';
import { parseFactDoubts } from '../../../shared/factDoubts';
import { normalizeWritingWeightConfig } from '../../../shared/writingWeights';
import type {
  ChapterItem,
  CharacterCard,
  ForeshadowItem,
  NovelProject,
  WriterFusionDna,
} from '../../../shared/types';
import { isRecord } from './guards';
import { cloneDefaultProject } from './defaults';
import { normalizeSceneBeatList } from './storyLedgerNormalizers';
import { extractExplicitProtagonistName } from './blueprintNames';

export function normalizeWriterFusionDna(raw: unknown): WriterFusionDna | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const sourceTitles = Array.isArray(raw.sourceTitles)
    ? raw.sourceTitles.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 8)
    : [];
  const fusionTraits = Array.isArray(raw.fusionTraits)
    ? raw.fusionTraits.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 8)
    : [];
  const sourceBookIds = Array.isArray(raw.sourceBookIds)
    ? raw.sourceBookIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 8)
    : undefined;
  const dialogueStyleGuide = Array.isArray(raw.dialogueStyleGuide)
    ? raw.dialogueStyleGuide.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 6)
    : undefined;
  const pacingGuidance = Array.isArray(raw.pacingGuidance)
    ? raw.pacingGuidance.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 6)
    : undefined;
  const worldRule = typeof raw.worldRule === 'string' && raw.worldRule.trim().length > 0 ? raw.worldRule.trim().slice(0, 600) : undefined;
  const goldenFinger = typeof raw.goldenFinger === 'string' && raw.goldenFinger.trim().length > 0 ? raw.goldenFinger.trim().slice(0, 600) : undefined;
  const blueprintId = typeof raw.blueprintId === 'string' && raw.blueprintId.trim().length > 0 ? raw.blueprintId.trim() : undefined;

  if (sourceTitles.length === 0 && fusionTraits.length === 0 && !worldRule && !goldenFinger) {
    return undefined;
  }

  return {
    ...(blueprintId ? { blueprintId } : {}),
    ...(sourceBookIds && sourceBookIds.length > 0 ? { sourceBookIds } : {}),
    sourceTitles,
    ...(worldRule ? { worldRule } : {}),
    ...(goldenFinger ? { goldenFinger } : {}),
    ...(dialogueStyleGuide && dialogueStyleGuide.length > 0 ? { dialogueStyleGuide } : {}),
    fusionTraits,
    ...(pacingGuidance && pacingGuidance.length > 0 ? { pacingGuidance } : {}),
  };
}

export function normalizeProject(raw: unknown): NovelProject {
  const defaults = cloneDefaultProject();
  if (!isRecord(raw)) {
    return defaults;
  }
  const targetPlatform =
    raw.targetPlatform === 'fanqie' ||
    raw.targetPlatform === 'qidian' ||
    raw.targetPlatform === 'feilu' ||
    raw.targetPlatform === 'custom'
      ? raw.targetPlatform
      : defaults.targetPlatform;

  const styles = Array.isArray(raw.styles)
    ? raw.styles.filter((item: unknown): item is string => typeof item === 'string' && item.trim().length > 0)
    : defaults.styles;

  const sourceBlueprintId =
    typeof raw.sourceBlueprintId === 'string' && raw.sourceBlueprintId.trim().length > 0
      ? raw.sourceBlueprintId.trim()
      : undefined;
  const sourceBookIds = Array.isArray(raw.sourceBookIds)
    ? raw.sourceBookIds.filter((item: unknown): item is string => typeof item === 'string' && item.trim().length > 0)
    : undefined;
  const fusionDna = normalizeWriterFusionDna(raw.fusionDna);
  const writerSkillIds = Array.isArray(raw.writerSkillIds)
    ? raw.writerSkillIds.filter((item: unknown): item is string => typeof item === 'string' && item.length > 0)
    : undefined;
  const writingWeights = normalizeWritingWeightConfig(raw.writingWeights);
  const targetChapterWords =
    typeof raw.targetChapterWords === 'number' && Number.isFinite(raw.targetChapterWords)
      ? Math.min(6000, Math.max(1000, Math.round(raw.targetChapterWords)))
      : undefined;

  return {
    id: typeof raw.id === 'string' && raw.id.trim().length > 0 ? raw.id : defaults.id,
    title: typeof raw.title === 'string' ? raw.title : defaults.title,
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : defaults.subtitle,
    premise: typeof raw.premise === 'string' ? raw.premise : defaults.premise,
    styles: [...styles],
    targetPlatform,
    goldenFinger: typeof raw.goldenFinger === 'string' ? raw.goldenFinger : defaults.goldenFinger,
    draftText: typeof raw.draftText === 'string' ? raw.draftText : defaults.draftText,
    ...(sourceBlueprintId ? { sourceBlueprintId } : {}),
    ...(sourceBookIds && sourceBookIds.length > 0 ? { sourceBookIds } : {}),
    ...(fusionDna ? { fusionDna } : {}),
    ...(targetChapterWords ? { targetChapterWords } : {}),
    ...(writerSkillIds ? { writerSkillIds } : {}),
    ...(writingWeights ? { writingWeights } : {}),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : defaults.updatedAt,
  };
}

export function sanitizeProjectId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length > 0 ? cleaned : 'default';
}

export function normalizeChapterItem(raw: unknown, fallbackNo: number): ChapterItem | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.title !== 'string') {
    return null;
  }
  const status =
    raw.status === 'outline' || raw.status === 'draft' || raw.status === 'polished'
      ? raw.status
      : typeof raw.content === 'string' && raw.content.trim().length > 0
        ? 'draft'
        : 'outline';
  const publishStatus =
    raw.publishStatus === 'unpublished' ||
    raw.publishStatus === 'scheduled' ||
    raw.publishStatus === 'published' ||
    raw.publishStatus === 'failed'
      ? raw.publishStatus
      : undefined;
  const publishedPlatforms = Array.isArray(raw.publishedPlatforms)
    ? raw.publishedPlatforms.filter(
        (p: unknown): p is string => typeof p === 'string' && p.trim().length > 0,
      )
    : undefined;

  return {
    id: raw.id.trim() || `ch-${Date.now()}-${fallbackNo}`,
    chapterNo:
      typeof raw.chapterNo === 'number' && Number.isFinite(raw.chapterNo) && raw.chapterNo >= 1
        ? Math.floor(raw.chapterNo)
        : fallbackNo,
    title: raw.title.trim() || `第${fallbackNo}章`,
    ...(typeof raw.volumeName === 'string' && raw.volumeName.trim().length > 0
      ? { volumeName: raw.volumeName.trim() }
      : {}),
    outlineHook: typeof raw.outlineHook === 'string' ? raw.outlineHook : '',
    outlineConflict: typeof raw.outlineConflict === 'string' ? raw.outlineConflict : '',
    outlinePayoff: typeof raw.outlinePayoff === 'string' ? raw.outlinePayoff : '',
    memeLine: typeof raw.memeLine === 'string' ? raw.memeLine : '',
    ...(normalizeSceneBeatList(raw.sceneBeats) ? { sceneBeats: normalizeSceneBeatList(raw.sceneBeats) } : {}),
    ...(Array.isArray(raw.skillIds) && raw.skillIds.length > 0
      ? { skillIds: raw.skillIds.filter((id: unknown): id is string => typeof id === 'string') }
      : {}),
    ...(typeof raw.chapterSummary === 'string' && raw.chapterSummary.trim().length > 0
      ? { chapterSummary: raw.chapterSummary.trim().slice(0, 260) }
      : {}),
    content: typeof raw.content === 'string' ? raw.content : '',
    ...(typeof raw.authorNote === 'string' && raw.authorNote.trim().length > 0
      ? { authorNote: raw.authorNote.trim() }
      : {}),
    status,
    ...(publishStatus ? { publishStatus } : {}),
    ...(publishStatus === 'failed' && typeof raw.publishError === 'string' && raw.publishError
      ? { publishError: raw.publishError }
      : {}),
    ...(typeof raw.scheduledAt === 'string' && raw.scheduledAt.trim().length > 0
      ? { scheduledAt: raw.scheduledAt.trim() }
      : {}),
    ...(typeof raw.publishedAt === 'string' && raw.publishedAt.trim().length > 0
      ? { publishedAt: raw.publishedAt.trim() }
      : {}),
    ...(publishedPlatforms && publishedPlatforms.length > 0 ? { publishedPlatforms } : {}),
    ...(typeof raw.aiScore === 'number' && Number.isFinite(raw.aiScore)
      ? { aiScore: Math.min(100, Math.max(0, Math.round(raw.aiScore))) }
      : {}),
    ...(parseFactDoubts(raw.factDoubts).length > 0 ? { factDoubts: parseFactDoubts(raw.factDoubts) } : {}),
    ...pickOtherVersion(raw),
    ...readGate(raw),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

export function normalizeCharacterCard(raw: unknown): CharacterCard | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') {
    return null;
  }
  const role =
    raw.role === 'protagonist' ||
    raw.role === 'antagonist' ||
    raw.role === 'ally' ||
    raw.role === 'mentor' ||
    raw.role === 'other'
      ? raw.role
      : 'other';
  const traits = Array.isArray(raw.traits)
    ? raw.traits.filter((t: unknown): t is string => typeof t === 'string' && t.trim().length > 0)
    : [];
  const archetype = typeof raw.archetype === 'string' ? raw.archetype : '';
  const notes = typeof raw.notes === 'string' ? raw.notes : '';
  let resolvedName = raw.name.trim();
  if (role === 'protagonist' && resolvedName === '主角') {
    const recovered = extractExplicitProtagonistName(`${archetype}\n${notes}`);
    if (recovered) {
      resolvedName = recovered;
    }
  }
  return {
    id: raw.id.trim() || `char-${Date.now()}`,
    name: resolvedName,
    role,
    archetype,
    traits,
    catchphrase: typeof raw.catchphrase === 'string' ? raw.catchphrase : '',
    currentState: typeof raw.currentState === 'string' ? raw.currentState : '',
    notes,
  };
}

export function normalizeForeshadowItem(raw: unknown): ForeshadowItem | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.title !== 'string') {
    return null;
  }
  const status = raw.status === 'resolved' ? 'resolved' : 'open';
  return {
    id: raw.id.trim() || `fs-${Date.now()}`,
    title: raw.title.trim(),
    detail: typeof raw.detail === 'string' ? raw.detail : '',
    plantedChapter:
      typeof raw.plantedChapter === 'number' && Number.isFinite(raw.plantedChapter)
        ? Math.max(1, Math.floor(raw.plantedChapter))
        : 1,
    ...(typeof raw.resolvedChapter === 'number' && Number.isFinite(raw.resolvedChapter)
      ? { resolvedChapter: Math.max(1, Math.floor(raw.resolvedChapter)) }
      : {}),
    status,
  };
}

export function assetsFileName(projectId: string): string {
  return `project-assets-${sanitizeProjectId(projectId)}.json`;
}
