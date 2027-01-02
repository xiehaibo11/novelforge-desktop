// IPC 入参校验：章节、故事账本、人物与伏笔。

import { pickOtherVersion } from '../../../shared/chapterPolish';
import { readGate } from '../../../shared/chapterIntegrity';
import { parseFactDoubts } from '../../../shared/factDoubts';
import type { ChapterItem, ChapterSceneBeat, CharacterCard, ForeshadowItem, StoryLedger, StoryLedgerEvent } from '../../../shared/types';
import { CHAPTER_PUBLISH_STATUSES, CHAPTER_STATUSES, CHARACTER_ROLES, FORESHADOW_STATUSES } from '../allowlists';
import { isFiniteNumber, isOneOf, isRecord, isStringArray, pickChapterSkillIds } from '../guards';

export function parseSceneBeatItem(raw: unknown, fallbackActNo: number): ChapterSceneBeat | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.location !== 'string' ||
    typeof raw.startState !== 'string' ||
    typeof raw.endState !== 'string' ||
    typeof raw.goal !== 'string' ||
    !isStringArray(raw.charactersPresent) ||
    !isStringArray(raw.sensoryAnchors)
  ) {
    return null;
  }
  return {
    actNo:
      isFiniteNumber(raw.actNo) && raw.actNo >= 1 ? Math.floor(raw.actNo) : fallbackActNo,
    location: raw.location.trim().slice(0, 64),
    charactersPresent: raw.charactersPresent.map((s) => s.trim().slice(0, 24)).slice(0, 8),
    startState: raw.startState.trim().slice(0, 180),
    endState: raw.endState.trim().slice(0, 180),
    sensoryAnchors: raw.sensoryAnchors.map((s) => s.trim().slice(0, 80)).slice(0, 5),
    goal: raw.goal.trim().slice(0, 220),
  };
}

export function parseStoryLedger(raw: unknown): StoryLedger | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.currentTimeLocation !== 'string' ||
    typeof raw.protagonistState !== 'string' ||
    !isStringArray(raw.inventory) ||
    !isStringArray(raw.worldRules) ||
    typeof raw.styleSample !== 'string' ||
    !Array.isArray(raw.chapterEvents) ||
    typeof raw.updatedAt !== 'string'
  ) {
    return null;
  }
  const eventByNo = new Map<number, StoryLedgerEvent>();
  for (const item of raw.chapterEvents) {
    if (
      !isRecord(item) ||
      !isFiniteNumber(item.chapterNo) ||
      typeof item.title !== 'string' ||
      typeof item.summary !== 'string' ||
      typeof item.location !== 'string' ||
      !isStringArray(item.keyChanges)
    ) {
      return null;
    }
    const chapterNo = Math.max(1, Math.floor(item.chapterNo));
    eventByNo.set(chapterNo, {
      chapterNo,
      title: item.title.slice(0, 64),
      summary: item.summary.slice(0, 240),
      location: item.location.slice(0, 64),
      keyChanges: item.keyChanges.slice(0, 6),
    });
  }
  const chapterEvents = Array.from(eventByNo.values())
    .sort((a, b) => a.chapterNo - b.chapterNo)
    .slice(-24);
  const irreversibleFacts = isStringArray(raw.irreversibleFacts)
    ? Array.from(new Set(raw.irreversibleFacts.map((s) => s.trim().slice(0, 100)).filter(Boolean))).slice(-60)
    : [];
  return {
    currentTimeLocation: raw.currentTimeLocation.slice(0, 80),
    protagonistState: raw.protagonistState.slice(0, 160),
    inventory: raw.inventory.slice(0, 24),
    worldRules: raw.worldRules.slice(0, 12),
    ...(irreversibleFacts.length > 0 ? { irreversibleFacts } : {}),
    styleSample: raw.styleSample.slice(0, 1800),
    chapterEvents,
    updatedAt: raw.updatedAt,
  };
}

export function parseChapterItem(raw: unknown): ChapterItem | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    !isFiniteNumber(raw.chapterNo) ||
    typeof raw.title !== 'string' ||
    typeof raw.outlineHook !== 'string' ||
    typeof raw.outlineConflict !== 'string' ||
    typeof raw.outlinePayoff !== 'string' ||
    typeof raw.memeLine !== 'string' ||
    typeof raw.content !== 'string' ||
    !isOneOf(raw.status, CHAPTER_STATUSES) ||
    typeof raw.updatedAt !== 'string'
  ) {
    return null;
  }
  const parsed: ChapterItem = {
    id: raw.id,
    chapterNo: Math.max(1, Math.floor(raw.chapterNo)),
    title: raw.title,
    outlineHook: raw.outlineHook,
    outlineConflict: raw.outlineConflict,
    outlinePayoff: raw.outlinePayoff,
    memeLine: raw.memeLine,
    content: raw.content,
    status: raw.status,
    updatedAt: raw.updatedAt,
    ...pickChapterSkillIds(raw),
    ...pickOtherVersion(raw),
    ...readGate(raw),
  };
  if (raw.sceneBeats !== undefined) {
    if (!Array.isArray(raw.sceneBeats)) return null;
    const beats: ChapterSceneBeat[] = [];
    for (let i = 0; i < Math.min(6, raw.sceneBeats.length); i += 1) {
      const b = parseSceneBeatItem(raw.sceneBeats[i], i + 1);
      if (!b) return null;
      beats.push(b);
    }
    if (beats.length > 0) {
      parsed.sceneBeats = beats;
    }
  }
  if (raw.chapterSummary !== undefined) {
    if (typeof raw.chapterSummary !== 'string') return null;
    if (raw.chapterSummary.trim().length > 0) {
      parsed.chapterSummary = raw.chapterSummary.trim().slice(0, 260);
    }
  }
  if (raw.volumeName !== undefined) {
    if (typeof raw.volumeName !== 'string') return null;
    if (raw.volumeName.trim().length > 0) {
      parsed.volumeName = raw.volumeName.trim();
    }
  }
  if (raw.authorNote !== undefined) {
    if (typeof raw.authorNote !== 'string') return null;
    if (raw.authorNote.trim().length > 0) {
      parsed.authorNote = raw.authorNote.trim();
    }
  }
  if (raw.publishStatus !== undefined) {
    if (!isOneOf(raw.publishStatus, CHAPTER_PUBLISH_STATUSES)) return null;
    parsed.publishStatus = raw.publishStatus;
  }
  if (typeof raw.publishError === 'string') parsed.publishError = raw.publishError;
  if (raw.scheduledAt !== undefined) {
    if (typeof raw.scheduledAt !== 'string') return null;
    if (raw.scheduledAt.trim().length > 0) {
      parsed.scheduledAt = raw.scheduledAt.trim();
    }
  }
  if (raw.publishedAt !== undefined) {
    if (typeof raw.publishedAt !== 'string') return null;
    if (raw.publishedAt.trim().length > 0) {
      parsed.publishedAt = raw.publishedAt.trim();
    }
  }
  if (raw.publishedPlatforms !== undefined) {
    if (!isStringArray(raw.publishedPlatforms)) return null;
    if (raw.publishedPlatforms.length > 0) {
      parsed.publishedPlatforms = [...raw.publishedPlatforms];
    }
  }
  if (raw.aiScore !== undefined) {
    if (!isFiniteNumber(raw.aiScore)) return null;
    parsed.aiScore = Math.min(100, Math.max(0, Math.round(raw.aiScore)));
  }
  const factDoubts = parseFactDoubts(raw.factDoubts);
  if (factDoubts.length > 0) parsed.factDoubts = factDoubts;
  return parsed;
}

export function parseCharacterCard(raw: unknown): CharacterCard | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    typeof raw.name !== 'string' ||
    !isOneOf(raw.role, CHARACTER_ROLES) ||
    typeof raw.archetype !== 'string' ||
    !isStringArray(raw.traits) ||
    typeof raw.catchphrase !== 'string' ||
    typeof raw.currentState !== 'string' ||
    typeof raw.notes !== 'string'
  ) {
    return null;
  }
  return {
    id: raw.id,
    name: raw.name,
    role: raw.role,
    archetype: raw.archetype,
    traits: [...raw.traits],
    catchphrase: raw.catchphrase,
    currentState: raw.currentState,
    notes: raw.notes,
  };
}

export function parseForeshadowItem(raw: unknown): ForeshadowItem | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    typeof raw.title !== 'string' ||
    typeof raw.detail !== 'string' ||
    !isFiniteNumber(raw.plantedChapter) ||
    !isOneOf(raw.status, FORESHADOW_STATUSES)
  ) {
    return null;
  }
  const parsed: ForeshadowItem = {
    id: raw.id,
    title: raw.title,
    detail: raw.detail,
    plantedChapter: Math.max(1, Math.floor(raw.plantedChapter)),
    status: raw.status,
  };
  if (raw.resolvedChapter !== undefined) {
    if (!isFiniteNumber(raw.resolvedChapter)) return null;
    parsed.resolvedChapter = Math.max(1, Math.floor(raw.resolvedChapter));
  }
  return parsed;
}
