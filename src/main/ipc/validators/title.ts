// IPC 入参校验：选题生成与换名。

import type { TitleGenerateRequest, TitleReplaceRequest } from '../../../shared/types';
import { isFiniteNumber, isRecord, isStringArray } from '../guards';

export function parseTitleGenerateRequest(raw: unknown): TitleGenerateRequest | null {
  if (!isRecord(raw) || typeof raw.premise !== 'string') {
    return null;
  }
  if (!isStringArray(raw.styles) || !isStringArray(raw.keywords)) {
    return null;
  }
  if (
    raw.premise.trim().length === 0 &&
    raw.keywords.length === 0 &&
    raw.styles.length === 0
  ) {
    return null;
  }

  const req: TitleGenerateRequest = {
    premise: raw.premise,
    styles: [...raw.styles],
    keywords: [...raw.keywords],
  };

  if (raw.count !== undefined) {
    if (!isFiniteNumber(raw.count) || raw.count < 1 || raw.count > 30) {
      return null;
    }
    req.count = Math.floor(raw.count);
  }

  if (raw.useLlm !== undefined) {
    if (typeof raw.useLlm !== 'boolean') {
      return null;
    }
    req.useLlm = raw.useLlm;
  }

  return req;
}

export function parseTitleReplaceRequest(raw: unknown): TitleReplaceRequest | null {
  if (!isRecord(raw) || typeof raw.conflictTitle !== 'string' || raw.conflictTitle.trim().length === 0) {
    return null;
  }
  if (raw.sourceIds !== undefined && !isStringArray(raw.sourceIds)) {
    return null;
  }
  if (raw.premise !== undefined && typeof raw.premise !== 'string') {
    return null;
  }
  if (raw.styles !== undefined && !isStringArray(raw.styles)) {
    return null;
  }
  if (raw.avoidTitles !== undefined && !isStringArray(raw.avoidTitles)) {
    return null;
  }
  if (raw.blueprintId !== undefined && typeof raw.blueprintId !== 'string') {
    return null;
  }
  if (raw.titleIdeaId !== undefined && typeof raw.titleIdeaId !== 'string') {
    return null;
  }
  return {
    conflictTitle: raw.conflictTitle.trim(),
    ...(raw.sourceIds ? { sourceIds: [...raw.sourceIds] } : {}),
    ...(raw.premise !== undefined ? { premise: raw.premise } : {}),
    ...(raw.styles ? { styles: [...raw.styles] } : {}),
    ...(raw.avoidTitles ? { avoidTitles: [...raw.avoidTitles] } : {}),
    ...(raw.blueprintId ? { blueprintId: raw.blueprintId.trim() } : {}),
    ...(raw.titleIdeaId ? { titleIdeaId: raw.titleIdeaId.trim() } : {}),
  };
}
