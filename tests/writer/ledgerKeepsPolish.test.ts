import { describe, expect, it } from 'vitest';
import type { ChapterItem } from '@shared/types';
import { useLedgerActions } from '../../src/renderer/components/writerStudio/useLedgerActions';
import { SAMPLE_CHAPTER } from './fixtures';

const OLD: ChapterItem = { ...SAMPLE_CHAPTER, id: 'a', content: '原来的正文', updatedAt: 'T0' };
const POLISHED: ChapterItem = { ...OLD, content: '精修后的正文', aiScore: 20, otherVersion: { content: OLD.content, polishedAt: 'T1' }, updatedAt: 'T1' };

/** 记账到一半时，后台把同一章精修完了；draft 是编辑器里的样子 */
async function syncWhilePolishing(draft: ChapterItem): Promise<ChapterItem> {
  const chaptersRef = { current: [OLD] };
  const ctx: Record<string, unknown> = {
    api: {
      extractChapterLedger: async () => {
        chaptersRef.current = [POLISHED];
        return { ok: true, data: { updatedLedger: {}, chapterSummary: '摘要', newCharacters: [], characterStateUpdates: [], resolvedForeshadowIds: [], newForeshadows: [] } };
      },
      saveStoryLedger: async () => ({ ok: true, data: {} }),
    },
    project: {}, characters: [], foreshadows: [], premiseDraft: '', chaptersRef,
    isMountedRef: { current: true }, stopRequestedRef: { current: false }, projectIdRef: { current: 'p' }, activeChapterIdRef: { current: null },
    persistChapterList: async (next: (latest: ChapterItem[]) => ChapterItem[]) => { chaptersRef.current = next(chaptersRef.current); return true; },
  };
  const shared = new Proxy(ctx, { get: (target, key) => target[String(key)] ?? (() => undefined) });
  await useLedgerActions(shared as unknown as Parameters<typeof useLedgerActions>[0]).handleExtractLedger(draft);
  return chaptersRef.current[0];
}

describe('记账时后台正好精修完同一章', () => {
  it('作者没动过正文就留精修版和原文底稿，只补上摘要', async () => {
    expect(await syncWhilePolishing(OLD)).toMatchObject({ content: '精修后的正文', aiScore: 20, chapterSummary: '摘要', otherVersion: { content: '原来的正文' } });
  });

  it('作者自己改过正文，以作者的为准', async () => {
    expect((await syncWhilePolishing({ ...OLD, content: '作者刚改的' })).content).toBe('作者刚改的');
  });
});
