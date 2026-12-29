import { describe, expect, it } from 'vitest';
import { isOfflineSampleCatalog, isRealDirectorySource } from '@shared/directoryDigest';
import type { DeconstructedBook } from '@shared/types';
import { stripOfflineCatalog } from '../../src/main/services/fusion/offlineCatalog';
import { buildOfflineSnapshotDirectory } from '../../src/main/services/fanqie/directory';

function makeBook(overrides: Partial<DeconstructedBook>): DeconstructedBook {
  return {
    id: 'd-1',
    bookId: '1001',
    title: '《测试书》',
    author: '作者',
    category: '玄幻',
    coreHook: '',
    goldenFingerPattern: '',
    pacingBeats: [],
    comedyAndMemeTechniques: [],
    protagonistArchetype: '',
    dialogueRatio: 0.3,
    conflictDensity: 0.5,
    tags: [],
    mode: 'local',
    analyzedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('directory source gating (C1)', () => {
  it('only live-api and cached directories count as real', () => {
    expect(isRealDirectorySource('live-api')).toBe(true);
    expect(isRealDirectorySource('cached')).toBe(true);
    expect(isRealDirectorySource('offline-snapshot')).toBe(false);
    expect(isRealDirectorySource(undefined)).toBe(false);
  });

  it('recognizes the offline snapshot pseudo catalog by its volume name', () => {
    const fake = buildOfflineSnapshotDirectory('fq-snap-demo');
    expect(fake.source).toBe('offline-snapshot');
    expect(isOfflineSampleCatalog(fake.chapters)).toBe(true);
    expect(isOfflineSampleCatalog([{ volumeName: '第一卷：真实卷' }])).toBe(false);
    expect(isOfflineSampleCatalog(undefined)).toBe(false);
  });

  it('strips polluted offline catalog from a deconstructed book before fusion', () => {
    const fake = buildOfflineSnapshotDirectory('fq-snap-demo');
    const polluted = makeBook({
      sourceChapterCount: fake.totalChapters,
      sourceVolumes: [...fake.volumes],
      sourceChapters: fake.chapters.map((ch) => ({ order: ch.order, title: ch.title, volumeName: ch.volumeName })),
    });
    const cleaned = stripOfflineCatalog(polluted);
    expect(cleaned.sourceChapters).toBeUndefined();
    expect(cleaned.sourceVolumes).toBeUndefined();
    expect(cleaned.sourceChapterCount).toBeUndefined();
    expect(cleaned.title).toBe(polluted.title);
  });

  it('keeps a real catalog untouched', () => {
    const real = makeBook({
      sourceChapterCount: 1,
      sourceChapters: [{ order: 1, title: '第1章 开始', volumeName: '第一卷：真实卷' }],
    });
    expect(stripOfflineCatalog(real)).toBe(real);
  });
});
