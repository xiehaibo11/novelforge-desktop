// IPC 入参校验：书名换名。

import type { TitleReplaceRequest } from '../../../shared/types';
import { isRecord, isStringArray } from '../guards';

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
