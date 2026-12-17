import type { ChapterSceneBeat, StoryLedger, StoryLedgerEvent } from '../../../shared/types';
import { createEmptyStoryLedger } from '../writerQualityHelpers';
import { isRecord } from './guards';

export function normalizeSceneBeatList(raw: unknown): ChapterSceneBeat[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  const beats: ChapterSceneBeat[] = [];
  for (let i = 0; i < Math.min(6, raw.length); i += 1) {
    const item = raw[i];
    if (!isRecord(item)) continue;
    const location = typeof item.location === 'string' ? item.location.trim().slice(0, 64) : '';
    const goal = typeof item.goal === 'string' ? item.goal.trim().slice(0, 220) : '';
    if (!location && !goal) continue;
    beats.push({
      actNo:
        typeof item.actNo === 'number' && Number.isFinite(item.actNo) && item.actNo >= 1
          ? Math.floor(item.actNo)
          : beats.length + 1,
      location: location || '本章核心场景',
      charactersPresent: Array.isArray(item.charactersPresent)
        ? item.charactersPresent
            .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 24))
            .slice(0, 8)
        : [],
      startState: typeof item.startState === 'string' ? item.startState.trim().slice(0, 180) : '',
      endState: typeof item.endState === 'string' ? item.endState.trim().slice(0, 180) : '',
      sensoryAnchors: Array.isArray(item.sensoryAnchors)
        ? item.sensoryAnchors
            .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 80))
            .slice(0, 5)
        : [],
      goal,
    });
  }
  return beats.length > 0 ? beats : undefined;
}

export function normalizeStoryLedger(raw: unknown): StoryLedger {
  const fallback = createEmptyStoryLedger();
  if (!isRecord(raw)) {
    return fallback;
  }
  const strList = (val: unknown, max: number, maxLen: number): string[] =>
    Array.isArray(val)
      ? Array.from(
          new Set(
            val
              .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
              .map((s) => s.trim().slice(0, maxLen)),
          ),
        ).slice(0, max)
      : [];

  const chapterEvents: StoryLedgerEvent[] = [];
  if (Array.isArray(raw.chapterEvents)) {
    for (const item of raw.chapterEvents.slice(-20)) {
      if (!isRecord(item) || typeof item.summary !== 'string') continue;
      const summary = item.summary.trim().slice(0, 220);
      if (!summary) continue;
      chapterEvents.push({
        chapterNo:
          typeof item.chapterNo === 'number' && Number.isFinite(item.chapterNo) && item.chapterNo >= 1
            ? Math.floor(item.chapterNo)
            : chapterEvents.length + 1,
        title: typeof item.title === 'string' ? item.title.trim().slice(0, 64) : '',
        summary,
        location: typeof item.location === 'string' ? item.location.trim().slice(0, 48) : '',
        keyChanges: strList(item.keyChanges, 5, 80),
      });
    }
  }

  return {
    currentTimeLocation:
      typeof raw.currentTimeLocation === 'string' ? raw.currentTimeLocation.trim().slice(0, 80) : '',
    protagonistState:
      typeof raw.protagonistState === 'string' ? raw.protagonistState.trim().slice(0, 160) : '',
    inventory: strList(raw.inventory, 24, 40),
    worldRules: strList(raw.worldRules, 12, 160),
    styleSample: typeof raw.styleSample === 'string' ? raw.styleSample.trim().slice(0, 1800) : '',
    chapterEvents: chapterEvents.sort((a, b) => a.chapterNo - b.chapterNo).slice(-15),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : fallback.updatedAt,
  };
}
