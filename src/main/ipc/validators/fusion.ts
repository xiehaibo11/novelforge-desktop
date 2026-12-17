// IPC 入参校验：拆书、融书推荐与融书请求。

import type { DeconstructRequest, FusionElementMapping, FusionRecommendRequest, FusionRequest, SourceChapterRef } from '../../../shared/types';
import { FANQIE_CHANNELS, FUSION_GENRES } from '../allowlists';
import { isFiniteNumber, isOneOf, isRecord, isStringArray } from '../guards';

export function parseDeconstructRequest(raw: unknown): DeconstructRequest | null {
  if (!isRecord(raw) || !isRecord(raw.book)) {
    return null;
  }
  const { book } = raw;
  if (
    typeof book.bookId !== 'string' ||
    typeof book.title !== 'string' ||
    book.title.trim().length === 0 ||
    typeof book.author !== 'string' ||
    typeof book.category !== 'string' ||
    !isStringArray(book.tags) ||
    typeof book.abstract !== 'string'
  ) {
    return null;
  }
  if (book.sampleText !== undefined && typeof book.sampleText !== 'string') {
    return null;
  }
  if (raw.useLlm !== undefined && typeof raw.useLlm !== 'boolean') {
    return null;
  }

  let sourceChapterCount: number | undefined;
  if (book.sourceChapterCount !== undefined) {
    if (!isFiniteNumber(book.sourceChapterCount) || book.sourceChapterCount < 1) {
      return null;
    }
    sourceChapterCount = Math.min(20000, Math.floor(book.sourceChapterCount));
  }

  let sourceVolumes: string[] | undefined;
  if (book.sourceVolumes !== undefined) {
    if (!isStringArray(book.sourceVolumes)) {
      return null;
    }
    sourceVolumes = book.sourceVolumes
      .map((v) => v.trim().slice(0, 48))
      .filter((v) => v.length > 0)
      .slice(0, 40);
  }

  let sourceChapters: SourceChapterRef[] | undefined;
  if (book.sourceChapters !== undefined) {
    if (!Array.isArray(book.sourceChapters)) {
      return null;
    }
    const parsedChapters: SourceChapterRef[] = [];
    for (let i = 0; i < Math.min(book.sourceChapters.length, 2000); i += 1) {
      const entry = book.sourceChapters[i];
      if (!isRecord(entry) || typeof entry.title !== 'string' || entry.title.trim().length === 0) {
        continue;
      }
      const order =
        isFiniteNumber(entry.order) && entry.order > 0 ? Math.floor(entry.order) : parsedChapters.length + 1;
      const volumeName =
        typeof entry.volumeName === 'string' && entry.volumeName.trim().length > 0
          ? entry.volumeName.trim().slice(0, 48)
          : undefined;
      parsedChapters.push({
        order,
        title: entry.title.trim().slice(0, 80),
        ...(volumeName ? { volumeName } : {}),
      });
    }
    if (parsedChapters.length > 0) {
      sourceChapters = parsedChapters;
    }
  }

  return {
    book: {
      bookId: book.bookId,
      title: book.title,
      author: book.author,
      category: book.category,
      tags: [...book.tags],
      abstract: book.abstract,
      sampleText: book.sampleText,
      ...(sourceChapterCount !== undefined ? { sourceChapterCount } : {}),
      ...(sourceVolumes && sourceVolumes.length > 0 ? { sourceVolumes } : {}),
      ...(sourceChapters && sourceChapters.length > 0 ? { sourceChapters } : {}),
    },
    useLlm: raw.useLlm,
  };
}

export function parseFusionRecommendRequest(raw: unknown): FusionRecommendRequest | null {
  if (!isRecord(raw) || !isRecord(raw.seedBook)) {
    return null;
  }
  const seed = raw.seedBook;
  if (
    typeof seed.bookId !== 'string' ||
    seed.bookId.trim().length === 0 ||
    typeof seed.title !== 'string' ||
    seed.title.trim().length === 0 ||
    typeof seed.author !== 'string' ||
    typeof seed.category !== 'string' ||
    !isStringArray(seed.tags) ||
    typeof seed.abstract !== 'string'
  ) {
    return null;
  }
  if (seed.channel !== undefined && !isOneOf(seed.channel, FANQIE_CHANNELS)) {
    return null;
  }
  const limit =
    raw.limit !== undefined && isFiniteNumber(raw.limit)
      ? Math.min(12, Math.max(4, Math.floor(raw.limit)))
      : undefined;

  const candidatePool: FusionRecommendRequest['candidatePool'] = Array.isArray(raw.candidatePool)
    ? raw.candidatePool
        .filter((item): item is NonNullable<FusionRecommendRequest['candidatePool']>[number] => {
          if (!isRecord(item)) return false;
          return (
            typeof item.bookId === 'string' &&
            typeof item.title === 'string' &&
            typeof item.author === 'string' &&
            typeof item.category === 'string' &&
            isStringArray(item.tags) &&
            typeof item.abstract === 'string' &&
            isFiniteNumber(item.score)
          );
        })
        .slice(0, 120)
    : undefined;

  return {
    seedBook: {
      bookId: seed.bookId.trim(),
      title: seed.title.trim(),
      author: seed.author.trim(),
      category: seed.category.trim(),
      tags: [...seed.tags],
      abstract: seed.abstract,
      ...(seed.channel ? { channel: seed.channel } : {}),
    },
    ...(candidatePool ? { candidatePool } : {}),
    ...(limit !== undefined ? { limit } : {}),
  };
}

export function parseFusionRequest(raw: unknown): FusionRequest | null {
  if (!isRecord(raw) || !isRecord(raw.weights)) {
    return null;
  }
  if (
    !isStringArray(raw.sourceIds) ||
    typeof raw.projectTitle !== 'string' ||
    typeof raw.premise !== 'string' ||
    !isStringArray(raw.styles) ||
    typeof raw.useLlm !== 'boolean'
  ) {
    return null;
  }

  const { worldBuilding, goldenFinger, pacingAndCoolPoints, comedyAndMemes } = raw.weights;
  if (
    !isFiniteNumber(worldBuilding) ||
    !isFiniteNumber(goldenFinger) ||
    !isFiniteNumber(pacingAndCoolPoints) ||
    !isFiniteNumber(comedyAndMemes)
  ) {
    return null;
  }

  const req: FusionRequest = {
    sourceIds: [...raw.sourceIds],
    projectTitle: raw.projectTitle,
    premise: raw.premise,
    styles: [...raw.styles],
    weights: { worldBuilding, goldenFinger, pacingAndCoolPoints, comedyAndMemes },
    useLlm: raw.useLlm,
  };

  if (raw.genreFocus !== undefined) {
    if (!isOneOf(raw.genreFocus, FUSION_GENRES)) {
      return null;
    }
    req.genreFocus = raw.genreFocus;
  }
  if (raw.chapterCount !== undefined) {
    if (!isFiniteNumber(raw.chapterCount) || raw.chapterCount < 3 || raw.chapterCount > 2000) {
      return null;
    }
    req.chapterCount = Math.floor(raw.chapterCount);
  }
  if (raw.fullBookReference !== undefined) {
    if (typeof raw.fullBookReference !== 'boolean') {
      return null;
    }
    req.fullBookReference = raw.fullBookReference;
  }
  if (raw.referenceBookId !== undefined) {
    if (typeof raw.referenceBookId !== 'string') {
      return null;
    }
    if (raw.referenceBookId.trim().length > 0) {
      req.referenceBookId = raw.referenceBookId.trim();
    }
  }
  if (raw.elementMapping !== undefined) {
    if (!isRecord(raw.elementMapping)) {
      return null;
    }
    const mapping: FusionElementMapping = {};
    const mapKeys = [
      'worldSourceId',
      'goldenFingerSourceId',
      'pacingSourceId',
      'comedySourceId',
    ] as const;
    for (const key of mapKeys) {
      const val = raw.elementMapping[key];
      if (val !== undefined) {
        if (typeof val !== 'string') {
          return null;
        }
        if (val.trim().length > 0) {
          mapping[key] = val.trim();
        }
      }
    }
    req.elementMapping = mapping;
  }
  if (raw.sourceDrivenOnly !== undefined) {
    if (typeof raw.sourceDrivenOnly !== 'boolean') {
      return null;
    }
    req.sourceDrivenOnly = raw.sourceDrivenOnly;
  }

  return req;
}
