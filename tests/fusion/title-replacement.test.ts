import { describe, expect, it, vi } from 'vitest';
import type { DeconstructedBook, TitleIdea, TitleUniquenessReport } from '@shared/types';
import type { IpcHandlerDeps } from '../../src/main/ipc/deps';
import { createFindVerifiedUniqueReplacement } from '../../src/main/ipc/titleReplacement';

function candidate(title: string): TitleIdea {
  return { id: title, title, angle: '角度', hookScore: 80, reason: '理由' };
}

function report(title: string, status: TitleUniquenessReport['status']): TitleUniquenessReport {
  return {
    title,
    normalizedTitle: title,
    status,
    maxSimilarity: status === 'unique' ? 0 : 100,
    exactMatches: [],
    similarMatches: [],
    checkedSources: [],
    checkedAt: '2026-01-01T00:00:00.000Z',
    summary: status,
  };
}

const opts = {
  conflictTitle: '《撞车书名》',
  premise: '',
  styles: [],
  sources: [] as readonly DeconstructedBook[],
  avoidTitles: [],
};

describe('findVerifiedUniqueReplacement (C3/C8)', () => {
  it('returns null when no candidate is unique, and never writes a duplicate title', async () => {
    const fusion = {
      generateReplacementCandidates: vi.fn((o: { salt: number }) =>
        [1, 2].map((i) => candidate(`候选${o.salt}-${i}`)),
      ),
    };
    const titleCheck = {
      checkTitlesBatch: vi.fn(async (titles: readonly string[]) =>
        titles.map((t) => report(t, 'duplicate')),
      ),
      checkTitleUniqueness: vi.fn(),
    };
    const find = createFindVerifiedUniqueReplacement({
      fusion,
      titleCheck,
    } as unknown as Pick<IpcHandlerDeps, 'fusion' | 'titleCheck'>);

    await expect(find(opts)).resolves.toBeNull();
    expect(titleCheck.checkTitlesBatch).toHaveBeenCalledTimes(3);
    expect(titleCheck.checkTitleUniqueness).not.toHaveBeenCalled();
  });

  it('checks each round as one batch and stops at the first unique candidate', async () => {
    const fusion = {
      generateReplacementCandidates: vi.fn(() => [candidate('甲'), candidate('乙'), candidate('丙')]),
    };
    const titleCheck = {
      checkTitlesBatch: vi.fn(async (titles: readonly string[]) =>
        titles.map((t) => report(t, t === '乙' ? 'unique' : 'duplicate')),
      ),
      checkTitleUniqueness: vi.fn(),
    };
    const find = createFindVerifiedUniqueReplacement({
      fusion,
      titleCheck,
    } as unknown as Pick<IpcHandlerDeps, 'fusion' | 'titleCheck'>);

    const result = await find(opts);
    expect(result?.idea.title).toBe('乙');
    expect(result?.report.status).toBe('unique');
    expect(titleCheck.checkTitlesBatch).toHaveBeenCalledTimes(1);
    expect(titleCheck.checkTitlesBatch).toHaveBeenCalledWith(['甲', '乙', '丙'], false);
  });
});
