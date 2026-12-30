// IPC 入参校验：章节生成请求。

import type { ChapterGenerateRequest, ChapterSceneBeat, CharacterCard, ForeshadowItem, WriterFusionDna } from '../../../shared/types';
import { CONTINUATION_DIRECTIONS } from '../allowlists';
import { isFiniteNumber, isOneOf, isRecord, isStringArray, pickWriterSkillIds } from '../guards';
import { parseChapterItem, parseCharacterCard, parseForeshadowItem, parseSceneBeatItem, parseStoryLedger } from './writer';

export function parseChapterGenerateRequest(raw: unknown): ChapterGenerateRequest | null {
  if (!isRecord(raw) || !isRecord(raw.project)) return null;
  if (raw.mode !== 'expand' && raw.mode !== 'continue') return null;
  if (typeof raw.useLlm !== 'boolean') return null;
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

  const req: ChapterGenerateRequest = {
    mode: raw.mode,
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
    useLlm: raw.useLlm,
  };
  if (raw.direction !== undefined) {
    if (!isOneOf(raw.direction, CONTINUATION_DIRECTIONS)) return null;
    req.direction = raw.direction;
  }
  if (raw.customInstruction !== undefined) {
    if (typeof raw.customInstruction !== 'string') return null;
    const trimmed = raw.customInstruction.trim();
    if (trimmed.length > 0) {
      req.customInstruction = trimmed.slice(0, 600);
    }
  }
  if (raw.fusionDna !== undefined) {
    if (!isRecord(raw.fusionDna)) return null;
    const fd = raw.fusionDna;
    const sourceTitles = Array.isArray(fd.sourceTitles)
      ? fd.sourceTitles
          .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s) => s.trim().slice(0, 64))
          .slice(0, 8)
      : [];
    const fusionTraits = Array.isArray(fd.fusionTraits)
      ? fd.fusionTraits
          .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s) => s.trim().slice(0, 260))
          .slice(0, 10)
      : [];
    const dialogueStyleGuide = Array.isArray(fd.dialogueStyleGuide)
      ? fd.dialogueStyleGuide
          .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s) => s.trim().slice(0, 180))
          .slice(0, 6)
      : undefined;
    const pacingGuidance = Array.isArray(fd.pacingGuidance)
      ? fd.pacingGuidance
          .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s) => s.trim().slice(0, 200))
          .slice(0, 6)
      : undefined;
    const parsedDna: WriterFusionDna = {
      sourceTitles,
      fusionTraits,
      ...(typeof fd.worldRule === 'string' && fd.worldRule.trim()
        ? { worldRule: fd.worldRule.trim().slice(0, 400) }
        : {}),
      ...(typeof fd.goldenFinger === 'string' && fd.goldenFinger.trim()
        ? { goldenFinger: fd.goldenFinger.trim().slice(0, 320) }
        : {}),
      ...(dialogueStyleGuide && dialogueStyleGuide.length > 0 ? { dialogueStyleGuide } : {}),
      ...(pacingGuidance && pacingGuidance.length > 0 ? { pacingGuidance } : {}),
    };
    if (
      parsedDna.fusionTraits.length > 0 ||
      parsedDna.worldRule ||
      parsedDna.goldenFinger ||
      (parsedDna.pacingGuidance && parsedDna.pacingGuidance.length > 0)
    ) {
      req.fusionDna = parsedDna;
    }
  }
  if (raw.storyLedger !== undefined) {
    const ledger = parseStoryLedger(raw.storyLedger);
    if (!ledger) return null;
    req.storyLedger = ledger;
  }
  if (raw.sceneBeats !== undefined) {
    if (!Array.isArray(raw.sceneBeats)) return null;
    const beats: ChapterSceneBeat[] = [];
    for (let i = 0; i < Math.min(6, raw.sceneBeats.length); i += 1) {
      const b = parseSceneBeatItem(raw.sceneBeats[i], i + 1);
      if (!b) return null;
      beats.push(b);
    }
    if (beats.length > 0) {
      req.sceneBeats = beats;
    }
  }
  if (raw.styleSample !== undefined) {
    if (typeof raw.styleSample !== 'string') return null;
    req.styleSample = raw.styleSample.slice(0, 1800);
  }
  if (raw.autoPlanBeats !== undefined) {
    if (typeof raw.autoPlanBeats !== 'boolean') return null;
    req.autoPlanBeats = raw.autoPlanBeats;
  }
  if (raw.previousChapterSummary !== undefined) {
    if (typeof raw.previousChapterSummary !== 'string') return null;
    req.previousChapterSummary = raw.previousChapterSummary.slice(0, 3000);
  }
  if (raw.requireLlm === true) req.requireLlm = true;
  if (raw.nextChapterOutline !== undefined) {
    if (typeof raw.nextChapterOutline !== 'string') return null;
    req.nextChapterOutline = raw.nextChapterOutline.slice(0, 1200);
  }
  if (typeof raw.avoidRepeatNote === 'string') req.avoidRepeatNote = raw.avoidRepeatNote.slice(0, 1500);
  if (raw.projectId !== undefined) {
    if (typeof raw.projectId !== 'string' || raw.projectId.trim().length > 120) return null;
    if (raw.projectId.trim().length > 0) {
      req.projectId = raw.projectId.trim();
    }
  }
  if (raw.targetWords !== undefined) {
    if (!isFiniteNumber(raw.targetWords) || raw.targetWords < 200 || raw.targetWords > 6000) {
      return null;
    }
    req.targetWords = Math.floor(raw.targetWords);
  }
  return req;
}
