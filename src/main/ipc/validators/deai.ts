// IPC 入参校验：去 AI 味选项。

import type { DeAiOptions } from '../../../shared/types';
import { DEAI_GENRE_PROFILES, DEAI_INTENSITIES } from '../allowlists';
import { isOneOf, isRecord, isStringArray, pickWriterSkillIds } from '../guards';

export function parseDeAiOptions(raw: unknown): DeAiOptions | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (!isOneOf(raw.intensity, DEAI_INTENSITIES)) {
    return null;
  }
  if (
    typeof raw.preserveDialogue !== 'boolean' ||
    !isStringArray(raw.styleTags)
  ) {
    return null;
  }

  const parsed: DeAiOptions = {
    intensity: raw.intensity,
    preserveDialogue: raw.preserveDialogue,
    styleTags: [...raw.styleTags],
    ...pickWriterSkillIds(raw),
  };

  if (raw.genreProfile !== undefined) {
    if (!isOneOf(raw.genreProfile, DEAI_GENRE_PROFILES)) {
      return null;
    }
    parsed.genreProfile = raw.genreProfile;
  }
  if (raw.customCliches !== undefined) {
    if (!isStringArray(raw.customCliches)) {
      return null;
    }
    parsed.customCliches = [...raw.customCliches];
  }
  if (isStringArray(raw.overusedPhrases)) {
    parsed.overusedPhrases = raw.overusedPhrases.slice(0, 40);
  }

  return parsed;
}
