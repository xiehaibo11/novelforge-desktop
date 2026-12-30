// IPC 入参校验：场景规划、章节审阅与修订。

import type { ChapterReviewCategory, ChapterReviewIssue, ChapterReviewRequest, ChapterReviewSeverity, ChapterReviseRequest, CharacterCard, ForeshadowItem, PlanSceneBeatsRequest, StoryLedger } from '../../../shared/types';
import { isFiniteNumber, isOneOf, isRecord, isStringArray, pickWriterSkillIds } from '../guards';
import { parseChapterItem, parseCharacterCard, parseForeshadowItem, parseStoryLedger } from './writer';

const REVIEW_CATEGORIES: ReadonlySet<ChapterReviewCategory> = new Set<ChapterReviewCategory>([
  'drift',
  'canon',
  'detail',
  'character',
  'pacing',
]);
const REVIEW_SEVERITIES: ReadonlySet<ChapterReviewSeverity> = new Set<ChapterReviewSeverity>([
  'high',
  'medium',
  'low',
]);

export function parsePlanSceneBeatsRequest(raw: unknown): PlanSceneBeatsRequest | null {
  if (!isRecord(raw) || !isRecord(raw.project) || typeof raw.useLlm !== 'boolean') return null;
  const chapter = parseChapterItem(raw.chapter);
  if (!chapter) return null;
  if (
    typeof raw.project.title !== 'string' ||
    typeof raw.project.premise !== 'string' ||
    typeof raw.project.goldenFinger !== 'string' ||
    !isStringArray(raw.project.styles)
  ) {
    return null;
  }
  if (!Array.isArray(raw.characters) || !Array.isArray(raw.openForeshadows)) return null;
  const characters: CharacterCard[] = [];
  for (const c of raw.characters) {
    const parsed = parseCharacterCard(c);
    if (!parsed) return null;
    characters.push(parsed);
  }
  const openForeshadows: ForeshadowItem[] = [];
  for (const f of raw.openForeshadows) {
    const parsed = parseForeshadowItem(f);
    if (!parsed) return null;
    openForeshadows.push(parsed);
  }
  let storyLedger: StoryLedger | undefined;
  if (raw.storyLedger !== undefined) {
    const parsed = parseStoryLedger(raw.storyLedger);
    if (!parsed) return null;
    storyLedger = parsed;
  }
  if (raw.previousChapterSummary !== undefined && typeof raw.previousChapterSummary !== 'string') {
    return null;
  }
  if (raw.nextChapterOutline !== undefined && typeof raw.nextChapterOutline !== 'string') return null;
  return {
    chapter,
    project: {
      title: raw.project.title,
      premise: raw.project.premise,
      goldenFinger: raw.project.goldenFinger,
      styles: [...raw.project.styles],
      ...pickWriterSkillIds(raw.project),
    },
    characters,
    openForeshadows,
    ...(storyLedger ? { storyLedger } : {}),
    ...(typeof raw.previousChapterSummary === 'string'
      ? { previousChapterSummary: raw.previousChapterSummary.slice(0, 3000) }
      : {}),
    ...(typeof raw.nextChapterOutline === 'string' ? { nextChapterOutline: raw.nextChapterOutline.slice(0, 1200) } : {}),
    ...(typeof raw.avoidRepeatNote === 'string' ? { avoidRepeatNote: raw.avoidRepeatNote.slice(0, 1500) } : {}),
    useLlm: raw.useLlm,
  };
}

export function parseChapterReviewRequest(raw: unknown): ChapterReviewRequest | null {
  if (!isRecord(raw) || !isRecord(raw.project) || typeof raw.useLlm !== 'boolean') return null;
  const chapter = parseChapterItem(raw.chapter);
  if (!chapter) return null;
  if (
    typeof raw.project.title !== 'string' ||
    typeof raw.project.premise !== 'string' ||
    typeof raw.project.goldenFinger !== 'string' ||
    !isStringArray(raw.project.styles)
  ) {
    return null;
  }
  if (!Array.isArray(raw.characters) || !Array.isArray(raw.openForeshadows)) return null;
  const characters: CharacterCard[] = [];
  for (const c of raw.characters) {
    const parsed = parseCharacterCard(c);
    if (!parsed) return null;
    characters.push(parsed);
  }
  const openForeshadows: ForeshadowItem[] = [];
  for (const f of raw.openForeshadows) {
    const parsed = parseForeshadowItem(f);
    if (!parsed) return null;
    openForeshadows.push(parsed);
  }
  let storyLedger: StoryLedger | undefined;
  if (raw.storyLedger !== undefined) {
    const parsed = parseStoryLedger(raw.storyLedger);
    if (!parsed) return null;
    storyLedger = parsed;
  }
  if (
    raw.targetWords !== undefined &&
    (!isFiniteNumber(raw.targetWords) || raw.targetWords < 400 || raw.targetWords > 6000)
  ) {
    return null;
  }
  return {
    chapter,
    project: {
      title: raw.project.title,
      premise: raw.project.premise,
      goldenFinger: raw.project.goldenFinger,
      styles: [...raw.project.styles],
      ...pickWriterSkillIds(raw.project),
    },
    characters,
    openForeshadows,
    ...(storyLedger ? { storyLedger } : {}),
    ...(typeof raw.targetWords === 'number' ? { targetWords: Math.floor(raw.targetWords) } : {}),
    useLlm: raw.useLlm,
  };
}

export function parseChapterReviseRequest(raw: unknown): ChapterReviseRequest | null {
  const base = parseChapterReviewRequest(raw);
  if (!base || !isRecord(raw) || !Array.isArray(raw.issues)) return null;
  const issues: ChapterReviewIssue[] = [];
  for (const item of raw.issues.slice(0, 12)) {
    if (
      !isRecord(item) ||
      !isOneOf(item.category, REVIEW_CATEGORIES) ||
      !isOneOf(item.severity, REVIEW_SEVERITIES) ||
      typeof item.excerpt !== 'string' ||
      typeof item.problem !== 'string' ||
      typeof item.fixSuggestion !== 'string'
    ) {
      return null;
    }
    issues.push({
      category: item.category,
      severity: item.severity,
      excerpt: item.excerpt.slice(0, 120),
      problem: item.problem.slice(0, 200),
      fixSuggestion: item.fixSuggestion.slice(0, 220),
    });
  }
  return {
    ...base,
    issues,
  };
}
