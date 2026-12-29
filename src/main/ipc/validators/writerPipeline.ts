// IPC 入参校验：账本抽取、蓝图立项与下一章细纲。

import type { ChapterItem, CharacterCard, DraftOutline, ExtractLedgerRequest, ForeshadowItem, LaunchFromBlueprintRequest, NextChapterOutlineRequest, StoryLedger } from '../../../shared/types';
import { isFiniteNumber, isRecord, isStringArray, pickWriterSkillIds } from '../guards';
import { parseChapterItem, parseCharacterCard, parseForeshadowItem, parseStoryLedger } from './writer';

export function parseExtractLedgerRequest(raw: unknown): ExtractLedgerRequest | null {
  if (!isRecord(raw) || !isRecord(raw.project) || typeof raw.useLlm !== 'boolean') return null;
  const chapter = parseChapterItem(raw.chapter);
  const currentLedger = parseStoryLedger(raw.currentLedger);
  if (!chapter || !currentLedger) return null;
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
    currentLedger,
    useLlm: raw.useLlm,
  };
}

export function parseLaunchFromBlueprintRequest(raw: unknown): LaunchFromBlueprintRequest | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.blueprintId !== 'string' || raw.blueprintId.trim().length === 0) return null;
  if (raw.mode !== 'new-project' && raw.mode !== 'apply-current') return null;
  if (
    raw.chapterMergeMode !== undefined &&
    raw.chapterMergeMode !== 'replace' &&
    raw.chapterMergeMode !== 'append'
  ) {
    return null;
  }
  if (raw.chosenTitle !== undefined && typeof raw.chosenTitle !== 'string') return null;
  if (
    raw.targetChapterWords !== undefined &&
    (!isFiniteNumber(raw.targetChapterWords) ||
      raw.targetChapterWords < 1000 ||
      raw.targetChapterWords > 6000)
  ) {
    return null;
  }
  if (
    raw.startChapterNo !== undefined &&
    (!isFiniteNumber(raw.startChapterNo) || raw.startChapterNo < 1 || raw.startChapterNo > 500)
  ) {
    return null;
  }
  return {
    blueprintId: raw.blueprintId.trim(),
    mode: raw.mode,
    ...(raw.chapterMergeMode ? { chapterMergeMode: raw.chapterMergeMode } : {}),
    ...(raw.chosenTitle !== undefined ? { chosenTitle: raw.chosenTitle.trim() } : {}),
    ...(raw.targetChapterWords !== undefined
      ? { targetChapterWords: Math.floor(raw.targetChapterWords) }
      : {}),
    ...(raw.startChapterNo !== undefined ? { startChapterNo: Math.floor(raw.startChapterNo) } : {}),
  };
}

export function parseNextChapterOutlineRequest(raw: unknown): NextChapterOutlineRequest | null {
  if (!isRecord(raw) || !isRecord(raw.project)) return null;
  if (!isFiniteNumber(raw.nextChapterNo) || raw.nextChapterNo < 1 || raw.nextChapterNo > 5000) {
    return null;
  }
  if (typeof raw.useLlm !== 'boolean') return null;
  if (
    typeof raw.project.title !== 'string' ||
    typeof raw.project.premise !== 'string' ||
    typeof raw.project.goldenFinger !== 'string' ||
    !isStringArray(raw.project.styles)
  ) {
    return null;
  }
  if (
    !Array.isArray(raw.recentChapters) ||
    !Array.isArray(raw.characters) ||
    !Array.isArray(raw.openForeshadows)
  ) {
    return null;
  }

  const recentChapters: Array<
    Pick<
      ChapterItem,
      'chapterNo' | 'title' | 'outlineHook' | 'outlineConflict' | 'outlinePayoff' | 'content'
    >
  > = [];
  for (const ch of raw.recentChapters.slice(-4)) {
    if (
      !isRecord(ch) ||
      !isFiniteNumber(ch.chapterNo) ||
      typeof ch.title !== 'string' ||
      typeof ch.outlineHook !== 'string' ||
      typeof ch.outlineConflict !== 'string' ||
      typeof ch.outlinePayoff !== 'string' ||
      typeof ch.content !== 'string'
    ) {
      return null;
    }
    recentChapters.push({
      chapterNo: Math.max(1, Math.floor(ch.chapterNo)),
      title: ch.title,
      outlineHook: ch.outlineHook,
      outlineConflict: ch.outlineConflict,
      outlinePayoff: ch.outlinePayoff,
      content: ch.content.slice(-1500),
    });
  }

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
    const parsedLedger = parseStoryLedger(raw.storyLedger);
    if (!parsedLedger) return null;
    storyLedger = parsedLedger;
  }

  let draftOutline: DraftOutline | undefined;
  if (raw.draftOutline !== undefined) {
    const d = raw.draftOutline;
    if (!isRecord(d) || typeof d.outlineHook !== 'string' || typeof d.outlineConflict !== 'string' || typeof d.outlinePayoff !== 'string') return null;
    draftOutline = { outlineHook: d.outlineHook, outlineConflict: d.outlineConflict, outlinePayoff: d.outlinePayoff };
  }

  return {
    nextChapterNo: Math.floor(raw.nextChapterNo),
    project: {
      title: raw.project.title,
      premise: raw.project.premise,
      goldenFinger: raw.project.goldenFinger,
      styles: [...raw.project.styles],
      ...pickWriterSkillIds(raw.project),
    },
    recentChapters,
    characters,
    openForeshadows,
    ...(storyLedger ? { storyLedger } : {}),
    ...(draftOutline ? { draftOutline } : {}),
    useLlm: raw.useLlm,
  };
}
