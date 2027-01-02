import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT } from '@shared/constants';
import type { ChapterItem, CharacterCard, ExtractLedgerRequest, ForeshadowItem, StoryLedger } from '@shared/types';
import { WriterService } from '../../src/main/services/writerService';
import { createEmptyStoryLedger } from '../../src/main/services/writer/storyLedger';
import { useLedgerActions } from '../../src/renderer/components/writerStudio/useLedgerActions';
import { createConfiguredLlm, SAMPLE_CHAPTER, SAMPLE_CHARACTERS, SAMPLE_FORESHADOWS } from './fixtures';

const chapter: ChapterItem = { ...SAMPLE_CHAPTER, chapterNo: 3, content: '商队走散。林默捡回一支笔，发现赵明还活着。' };
const characters: CharacterCard[] = [
  SAMPLE_CHARACTERS[0],
  { ...SAMPLE_CHARACTERS[1], name: '赵明', currentState: '倒地失踪' },
];
const clues: ForeshadowItem[] = [
  { ...SAMPLE_FORESHADOWS[0], id: 'a', title: '失踪者' },
  { ...SAMPLE_FORESHADOWS[0], id: 'b', title: '毛笔', detail: '收在书房' },
  { ...SAMPLE_FORESHADOWS[0], id: 'c', title: '后续新线索', plantedChapter: 4 },
];

function makeRequest(): ExtractLedgerRequest {
  return {
    chapter, project: DEFAULT_PROJECT, characters, openForeshadows: clues,
    currentLedger: {
      ...createEmptyStoryLedger(), inventory: ['旧物'],
      chapterEvents: [{ chapterNo: 3, title: '', summary: '错误的原章摘要', location: '', keyChanges: [] }],
    },
  };
}

const modelAnswer = {
  chapterSummary: '找回失踪者', protagonistState: '在信局等候', inventory: [],
  newCharacters: [{ name: '赵执事', currentState: '已回到信局' }],
  resolvedForeshadowIds: [' a ', '后续新线索', 'a', '无此人'],
  newForeshadows: [{ id: 'b', title: '毛笔', detail: '已经交给林默' }, { title: '新线索', detail: '是否还有隐情？' }],
};

function model(): WriterService {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ choices: [{ message: { content: JSON.stringify(modelAnswer) } }] })));
  return new WriterService(async () => createConfiguredLlm());
}

afterEach(() => vi.unstubAllGlobals());

describe('记账只相信同一版正文', () => {
  it('角色状态可从重报的新卡、主角总状态恢复，伏笔可按原 ID 改写，后文线索不能提前回收', async () => {
    const result = await model().extractChapterLedger(makeRequest());
    expect(result.newCharacters).toEqual([]);
    expect(result.characterStateUpdates).toContainEqual({ name: '赵明', currentState: '已回到信局' });
    expect(result.characterStateUpdates).toContainEqual({ name: '林默', currentState: '在信局等候' });
    expect(result.resolvedForeshadowIds).toEqual(['a']);
    expect(result.newForeshadows[0]).toEqual({ ...clues[1], detail: '已经交给林默' });
    expect(result.updatedLedger.inventory).toEqual([]);
    expect(result.updatedLedger.chapterEvents[0].keyChanges).toEqual([]);
    const prompt = String(vi.mocked(fetch).mock.calls[0][1]?.body);
    expect(prompt).toContain('倒地失踪');
    expect(prompt).not.toContain('错误的原章摘要');
    expect(prompt).not.toContain('后续新线索');
  });

  it('已写到后面的章节，补旧章不能让角色和线索状态倒退', async () => {
    const req = makeRequest();
    req.currentLedger.chapterEvents.push({ chapterNo: 6, title: '', summary: '第六章秘密', location: '', keyChanges: [] });
    const result = await model().extractChapterLedger(req);
    expect(result.characterStateUpdates).toEqual([]);
    expect(result.newForeshadows.some((f) => f.id === 'b')).toBe(false);
    expect(result.updatedLedger.inventory).toEqual(['旧物']);
    const prompt = String(vi.mocked(fetch).mock.calls[0][1]?.body);
    expect(prompt).not.toContain('第六章秘密');
    expect(prompt).not.toContain('倒地失踪');
  });
});

function simulate() {
  const chaptersRef = { current: [{ ...chapter, chapterSummary: '找回失踪者' }] as ChapterItem[] };
  const charactersRef = { current: characters };
  const foreshadowsRef = { current: clues };
  const storyLedgerRef = { current: makeRequest().currentLedger };
  const projectIdRef = { current: 'p' };
  const api = {
    extractChapterLedger: vi.fn(async (request: ExtractLedgerRequest) => ({
      ok: true, data: await model().extractChapterLedger(request),
    })),
    saveStoryLedger: vi.fn(async (value: StoryLedger) => ({ ok: true, data: value })),
    saveCharacters: vi.fn(async (cards: CharacterCard[]) => ({ ok: true, data: cards })),
    saveForeshadows: vi.fn(async (items: ForeshadowItem[]) => ({ ok: true, data: items })),
  };
  const persistChapterList = vi.fn(async (replace: (current: ChapterItem[]) => ChapterItem[]) => {
    chaptersRef.current = replace(chaptersRef.current);
    return true;
  });
  const onNotify = vi.fn();
  const ctx = {
    api, charactersRef, foreshadowsRef, projectIdRef, storyLedgerRef, onNotify,
    project: DEFAULT_PROJECT, characters, foreshadows: clues, premiseDraft: '', chaptersRef,
    isMountedRef: { current: true }, stopRequestedRef: { current: false }, activeChapterIdRef: { current: null },
    ledgerSaveTimerRef: { current: null }, persistChapterList,
  };
  const mock = new Proxy<Record<string, unknown>>(ctx, { get: (target, key) => target[String(key)] ?? (() => undefined) });
  return { ...ctx, sync: useLedgerActions(mock as unknown as Parameters<typeof useLedgerActions>[0]).handleExtractLedger };
}

describe('写作页记账提交', () => {
  it('手动改稿时允许新摘要碰巧与旧摘要相同，单次调用后角色和旧线索同步到同一版正文', async () => {
    const s = simulate();
    const text = '改稿后林默捡回一支毛笔，赵明已经回了信局。';
    expect(await s.sync({ ...chapter, content: text })).toBe(true);
    expect(s.api.extractChapterLedger).toHaveBeenCalledTimes(1);
    expect(s.chaptersRef.current[0]).toMatchObject({ content: text, chapterSummary: '找回失踪者' });
    expect(s.storyLedgerRef.current.chapterEvents).toHaveLength(1);
    expect(s.storyLedgerRef.current.chapterEvents[0].summary).toBe('找回失踪者');
    expect(s.charactersRef.current[1].currentState).toBe('已回到信局');
    expect(s.foreshadowsRef.current.find((f) => f.id === 'b')?.detail).toBe('已经交给林默');
    expect(s.foreshadowsRef.current.find((f) => f.id === 'a')?.resolvedChapter).toBe(3);
    expect(s.foreshadowsRef.current.filter((f) => f.title === '毛笔')).toHaveLength(1);
  });

  it('记账中正文变了两次，丢弃过期结果，保留最新稿，不追加第三次提取', async () => {
    const s = simulate();
    const base = s.api.extractChapterLedger.getMockImplementation();
    if (!base) throw new Error('缺少模拟记账实现');
    s.api.extractChapterLedger.mockImplementation(async (req) => {
      s.chaptersRef.current = [{ ...chapter, content: req.chapter.content + '新' }];
      return base(req);
    });
    expect(await s.sync(chapter)).toBe(false);
    expect(s.api.extractChapterLedger).toHaveBeenCalledTimes(2);
    expect(s.chaptersRef.current[0].content).toBe(chapter.content + '新新');
    expect(s.api.saveStoryLedger).not.toHaveBeenCalled();
    expect(s.persistChapterList).not.toHaveBeenCalled();
  });

  it('记账中切书，不跨书提交', async () => {
    const s = simulate();
    const pending = s.sync(chapter);
    s.projectIdRef.current = 'another';
    expect(await pending).toBe(false);
    expect(s.api.saveCharacters).not.toHaveBeenCalled();
    expect(s.api.saveStoryLedger).not.toHaveBeenCalled();
  });

  it('存储失败时不标记为同步成功，不能误开下一章', async () => {
    const s = simulate();
    s.chaptersRef.current = [chapter];
    s.api.saveStoryLedger.mockRejectedValueOnce(new Error('模拟磁盘错误'));
    expect(await s.sync(chapter)).toBe(false);
    expect(s.persistChapterList).not.toHaveBeenCalled();
    expect(s.onNotify).not.toHaveBeenCalledWith(expect.anything(), 'success');
    expect(s.chaptersRef.current[0].chapterSummary).toBeUndefined();
  });
});
