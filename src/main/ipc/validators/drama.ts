// IPC 入参校验：短剧分镜、渲染与合成请求。

import type {
  DramaComposeRequest,
  DramaEpisode,
  DramaOneClickRequest,
  DramaRenderShotRequest,
  DramaStoryboardRequest,
} from '../../../shared/types';
import { DRAMA_ASPECTS, DRAMA_ENGINES, DRAMA_STYLES } from '../allowlists';
import { isFiniteNumber, isOneOf, isRecord } from '../guards';

export function isDramaEpisodePayload(raw: unknown): raw is DramaEpisode {
  return (
    isRecord(raw) &&
    typeof raw.id === 'string' &&
    raw.id.trim().length > 0 &&
    typeof raw.title === 'string' &&
    Array.isArray(raw.shots)
  );
}

export function parseDramaStoryboardRequest(raw: unknown): DramaStoryboardRequest | null {
  if (!isRecord(raw)) return null;
  if (
    !isOneOf(raw.aspectRatio, DRAMA_ASPECTS) ||
    !isOneOf(raw.visualStyle, DRAMA_STYLES) ||
    typeof raw.useLlm !== 'boolean'
  ) {
    return null;
  }
  if (raw.chapterId !== undefined && typeof raw.chapterId !== 'string') return null;
  if (raw.customTitle !== undefined && typeof raw.customTitle !== 'string') return null;
  if (raw.customScript !== undefined && typeof raw.customScript !== 'string') return null;
  if (raw.shotCount !== undefined && !isFiniteNumber(raw.shotCount)) return null;
  return {
    ...(raw.chapterId ? { chapterId: raw.chapterId.trim() } : {}),
    ...(raw.customTitle ? { customTitle: raw.customTitle.trim() } : {}),
    ...(raw.customScript ? { customScript: raw.customScript } : {}),
    ...(raw.shotCount !== undefined
      ? { shotCount: Math.min(12, Math.max(4, Math.floor(raw.shotCount))) }
      : {}),
    aspectRatio: raw.aspectRatio,
    visualStyle: raw.visualStyle,
    useLlm: raw.useLlm,
  };
}

export function parseDramaRenderShotRequest(raw: unknown): DramaRenderShotRequest | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.episodeId !== 'string' ||
    !raw.episodeId.trim() ||
    typeof raw.shotId !== 'string' ||
    !raw.shotId.trim() ||
    !isOneOf(raw.engine, DRAMA_ENGINES)
  ) {
    return null;
  }
  if (raw.newSeed !== undefined && typeof raw.newSeed !== 'boolean') return null;
  return {
    episodeId: raw.episodeId.trim(),
    shotId: raw.shotId.trim(),
    engine: raw.engine,
    ...(raw.newSeed !== undefined ? { newSeed: raw.newSeed } : {}),
  };
}

export function parseDramaComposeRequest(raw: unknown): DramaComposeRequest | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.episodeId !== 'string' ||
    !raw.episodeId.trim() ||
    typeof raw.enableTts !== 'boolean' ||
    typeof raw.enableSubtitleBurn !== 'boolean'
  ) {
    return null;
  }
  return {
    episodeId: raw.episodeId.trim(),
    enableTts: raw.enableTts,
    enableSubtitleBurn: raw.enableSubtitleBurn,
  };
}

export function parseDramaOneClickRequest(raw: unknown): DramaOneClickRequest | null {
  if (!isRecord(raw)) return null;
  if (
    !isOneOf(raw.aspectRatio, DRAMA_ASPECTS) ||
    !isOneOf(raw.visualStyle, DRAMA_STYLES) ||
    !isOneOf(raw.engine, DRAMA_ENGINES) ||
    typeof raw.useLlm !== 'boolean' ||
    typeof raw.enableTts !== 'boolean' ||
    typeof raw.enableSubtitleBurn !== 'boolean'
  ) {
    return null;
  }
  if (raw.episodeId !== undefined && typeof raw.episodeId !== 'string') return null;
  if (raw.chapterId !== undefined && typeof raw.chapterId !== 'string') return null;
  if (raw.customTitle !== undefined && typeof raw.customTitle !== 'string') return null;
  if (raw.customScript !== undefined && typeof raw.customScript !== 'string') return null;
  if (raw.shotCount !== undefined && !isFiniteNumber(raw.shotCount)) return null;
  return {
    ...(raw.episodeId ? { episodeId: raw.episodeId.trim() } : {}),
    ...(raw.chapterId ? { chapterId: raw.chapterId.trim() } : {}),
    ...(raw.customTitle ? { customTitle: raw.customTitle.trim() } : {}),
    ...(raw.customScript ? { customScript: raw.customScript } : {}),
    ...(raw.shotCount !== undefined
      ? { shotCount: Math.min(12, Math.max(4, Math.floor(raw.shotCount))) }
      : {}),
    aspectRatio: raw.aspectRatio,
    visualStyle: raw.visualStyle,
    engine: raw.engine,
    useLlm: raw.useLlm,
    enableTts: raw.enableTts,
    enableSubtitleBurn: raw.enableSubtitleBurn,
  };
}
