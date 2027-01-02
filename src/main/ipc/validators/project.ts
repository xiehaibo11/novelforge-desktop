// IPC 入参校验：项目创建与补丁。

import type { CreateProjectRequest, ProjectPatch } from '../../../shared/types';
import { normalizeWritingWeightConfig } from '../../../shared/writingWeights';
import { TARGET_PLATFORMS } from '../allowlists';
import { isOneOf, isRecord, isStringArray } from '../guards';

export function parseProjectPatch(raw: unknown): ProjectPatch | null {
  if (!isRecord(raw)) {
    return null;
  }
  const patch: ProjectPatch = {};
  const stringKeys = [
    'id',
    'title',
    'subtitle',
    'premise',
    'goldenFinger',
    'draftText',
    'updatedAt',
  ] as const;

  for (const key of stringKeys) {
    const val = raw[key];
    if (val !== undefined) {
      if (typeof val !== 'string') {
        return null;
      }
      patch[key] = val;
    }
  }

  if (raw.styles !== undefined) {
    if (!isStringArray(raw.styles)) {
      return null;
    }
    patch.styles = [...raw.styles];
  }

  if (raw.targetPlatform !== undefined) {
    if (!isOneOf(raw.targetPlatform, TARGET_PLATFORMS)) {
      return null;
    }
    patch.targetPlatform = raw.targetPlatform;
  }

  if (raw.writerSkillIds === null) {
    patch.writerSkillIds = null;
  } else if (raw.writerSkillIds !== undefined) {
    if (!isStringArray(raw.writerSkillIds) || raw.writerSkillIds.length > 200) {
      return null;
    }
    patch.writerSkillIds = [...raw.writerSkillIds];
  }

  if (raw.writingWeights === null) {
    patch.writingWeights = null;
  } else if (raw.writingWeights !== undefined) {
    const parsedWeights = normalizeWritingWeightConfig(raw.writingWeights);
    if (!parsedWeights) {
      return null;
    }
    patch.writingWeights = parsedWeights;
  }

  return patch;
}

export function parseCreateProjectRequest(raw: unknown): CreateProjectRequest | null {
  if (!isRecord(raw) || typeof raw.title !== 'string' || raw.title.trim().length === 0) {
    return null;
  }
  const req: CreateProjectRequest = { title: raw.title.trim() };
  if (raw.subtitle !== undefined) {
    if (typeof raw.subtitle !== 'string') return null;
    req.subtitle = raw.subtitle;
  }
  if (raw.premise !== undefined) {
    if (typeof raw.premise !== 'string') return null;
    req.premise = raw.premise;
  }
  if (raw.goldenFinger !== undefined) {
    if (typeof raw.goldenFinger !== 'string') return null;
    req.goldenFinger = raw.goldenFinger;
  }
  if (raw.styles !== undefined) {
    if (!isStringArray(raw.styles)) return null;
    req.styles = [...raw.styles];
  }
  if (raw.targetPlatform !== undefined) {
    if (!isOneOf(raw.targetPlatform, TARGET_PLATFORMS)) return null;
    req.targetPlatform = raw.targetPlatform;
  }
  return req;
}
