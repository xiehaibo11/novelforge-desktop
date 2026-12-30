import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROJECT } from '@shared/constants';
import type { ChapterItem, CharacterCard, ForeshadowItem } from '@shared/types';
import { createEmptyStoryLedger } from '../../src/main/services/writer/storyLedger';
import { fixConflicts } from '../../src/main/services/writer/factCheck';
import { WriterService } from '../../src/main/services/writerService';
import { createConfiguredLlm, SAMPLE_CHAPTER } from './fixtures';

const FACT = '胡老抠伸出五根手指，那卷发霉的兽皮最后收了顾行舟五十块灵砂。';
const written = (chapterNo: number, content: string): ChapterItem => ({ ...SAMPLE_CHAPTER, id: `c${chapterNo}`, chapterNo, title: `第${chapterNo}章：无关`, content, chapterSummary: `第${chapterNo}回的梗概` });
/** 第 1 章写着旧事，后面十章说的都是别的 */
const BOOK = [written(1, FACT), ...Array.from({ length: 10 }, (_, i) => written(i + 2, `${'天色阴沉，江面起了薄雾。'.repeat(20)}船到了第${i}个渡口。`))];
const CHAPTER: ChapterItem = { ...SAMPLE_CHAPTER, id: 'c12', chapterNo: 12, title: '第12章：再会胡老抠', outlineHook: '胡老抠又摆出发霉的兽皮', outlineConflict: '开口就要涨价', outlinePayoff: '当众压价' };

const card = (id: string, name: string, patch: Partial<CharacterCard> = {}): CharacterCard => ({
  id, name, role: 'other', archetype: `${name}的来历`, traits: [], catchphrase: '', currentState: '在场', notes: '', ...patch,
});
const CARDS = [
  card('p', '顾行舟', { role: 'protagonist' }),
  card('char-ledger-1-0', '闻言', { currentState: '于第1章《开局》登场' }),
  ...Array.from({ length: 20 }, (_, i) => card(`x${i}`, `路人${i}号`)),
  card('h', '胡老抠'),
];
const FORESHADOWS: ForeshadowItem[] = [
  ...Array.from({ length: 12 }, (_, i): ForeshadowItem => ({ id: `n${i}`, title: `渡口怪事${i}`, detail: '江面有灯', plantedChapter: 11, status: 'open' })),
  { id: 'old', title: '兽皮夹层', detail: '胡老抠的兽皮里还有半张残谱', plantedChapter: 1, status: 'open' },
];

function stub(answer: (prompt: string) => string): string[] {
  const prompts: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    const prompt = (JSON.parse(String(init?.body)) as { messages: { content: string }[] }).messages.at(-1)?.content ?? '';
    prompts.push(prompt);
    return new Response(JSON.stringify({ choices: [{ message: { content: answer(prompt) } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }));
  return prompts;
}

describe('写到后面还记得最早几章', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('规划细纲、拆分场、写正文都带上旧章原文、各章梗概和用得上的人物伏笔', async () => {
    const prompts = stub((p) => (p.includes('只输出本段新增') ? '他把兽皮推回去，摊前的人都笑了。'.repeat(80) : '{}'));
    const writer = new WriterService(async () => createConfiguredLlm());
    const base = { project: DEFAULT_PROJECT, characters: CARDS, openForeshadows: FORESHADOWS, useLlm: true };
    await writer.generateNextChapterOutline({ ...base, nextChapterNo: 12, recentChapters: [], storyLedger: createEmptyStoryLedger(), draftOutline: CHAPTER }, BOOK);
    await writer.planChapterSceneBeats({ ...base, chapter: CHAPTER }, BOOK);
    await writer.generateChapterText({ ...base, mode: 'expand', chapter: CHAPTER, targetWords: 4000 }, undefined, BOOK);
    const writing = prompts.filter((p) => !p.includes('新写的这章'));
    expect(writing.length).toBeGreaterThan(4);
    for (const prompt of writing) {
      expect(prompt).toContain(FACT);
      expect(prompt).toContain('第1章：第1回的梗概');
      expect(prompt).toContain('胡老抠的来历');
      expect(prompt).toContain('兽皮夹层');
      expect(prompt).not.toContain('- 闻言（');
    }
  });

  it('核对时翻得到五章以前的原话，凭它改正', async () => {
    stub((p) => JSON.stringify(p.includes('逐条判断') ? { fix: [1] } : { conflicts: [{ n: 1, before: '收了顾行舟五十块灵砂', why: '价钱不对', from: '八十块', to: '五十块' }] }));
    const text = '胡老抠那卷发霉的兽皮，当初收了他八十块灵砂。';
    const result = await fixConflicts(createConfiguredLlm(), text, { chapterNo: 12, priorChapters: BOOK, characters: [] });
    expect(result.text).toBe(text.replace('八十块', '五十块'));
  });

  it('精修中间的章节：人物身份照给，记到后面去的处境不给', async () => {
    const prompts = stub(() => '{"conflicts":[]}');
    const later = { ...createEmptyStoryLedger(), chapterEvents: [{ chapterNo: 30, title: '', summary: '', location: '', keyChanges: [] }] };
    await fixConflicts(createConfiguredLlm(), '胡老抠笑了。', { chapterNo: 12, priorChapters: BOOK, characters: [card('h', '胡老抠', { currentState: '三十章已经死了' })], storyLedger: later });
    expect(prompts[0]).toContain('胡老抠的来历');
    expect(prompts[0]).not.toContain('三十章已经死了');
  });

  it('大模型说没有新人物，就不拿本地规则认的词建卡', async () => {
    stub(() => JSON.stringify({ chapterSummary: '摘要', newCharacters: [] }));
    const extracted = await new WriterService(async () => createConfiguredLlm()).extractChapterLedger({
      chapter: { ...CHAPTER, content: '“连她冷笑一声，上前一步。”' }, project: DEFAULT_PROJECT, characters: [], openForeshadows: [], currentLedger: createEmptyStoryLedger(), useLlm: true,
    });
    expect(extracted.newCharacters).toEqual([]);
  });
});
