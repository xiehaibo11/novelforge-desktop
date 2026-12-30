import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '@shared/constants';
import type { ChapterItem, LlmConfig, StoryLedger } from '@shared/types';
import { factDoubtsAfterWriting, openFactDoubts } from '@shared/factDoubts';
import { parseChapterItem } from '../../src/main/ipc/validators/writer';
import { fixConflicts } from '../../src/main/services/writer/factCheck';
import type { FactSource } from '../../src/main/services/writer/factCheck';

const llm: LlmConfig = { ...DEFAULT_SETTINGS.llm, apiKey: 'sk-test', baseUrl: 'https://api.example.com/v1', model: 'm', timeoutMs: 5000 };
const chapter = (chapterNo: number, content: string): ChapterItem => ({
  id: `c${chapterNo}`, chapterNo, title: `第${chapterNo}章`, outlineHook: '', outlineConflict: '', outlinePayoff: '', memeLine: '',
  content, status: 'draft', updatedAt: '',
});
const PRIOR = '鹤鸣上房在后院东头，窗子正对碑脚。\n他左掌的焦洞泡得发白。\n打更的麻六蹲在墙根。';
const TEXT = '苏青禾留在松风上房记账，没有出门。\n赵虎把右掌缩回怀里，右掌还在抖。\n更夫蔡六顺敲了两下梆子。';
const ledger = (chapterNo: number): StoryLedger => ({
  currentTimeLocation: '', protagonistState: '主角在后面的章节里断了腿', inventory: [], worldRules: [], styleSample: '', updatedAt: '',
  chapterEvents: [{ chapterNo, title: '', summary: '事件', location: '', keyChanges: [] }],
});
const source = (patch: Partial<FactSource> = {}): FactSource => ({ chapterNo: 2, priorChapters: [chapter(1, PRIOR), chapter(3, '后文的事')], characters: [], ...patch });

const CONFLICTS = [
  { n: 1, before: '鹤鸣上房在后院东头，窗子正对碑脚', why: '房名不对', from: '松风上房', to: '鹤鸣上房' },
  { n: 2, before: '他左掌的焦洞泡得发白。', why: '伤在左掌', from: '右掌缩回', to: '左掌缩回' },
  { n: 2, before: '他左掌的焦洞泡得发白。', why: '伤在左掌', from: '右掌还在抖', to: '左掌还在抖' },
  { n: 3, before: '打更的麻六蹲在墙根', why: '更夫叫麻六', from: '蔡六顺', to: '麻六' },
  { n: 3, before: '前文根本没有这句话', why: '编的证据', from: '两下', to: '三下' },
  { n: 9, before: PRIOR.split('\n')[0], why: '编号不存在', from: '梆子', to: '铜锣' },
];

function stub(conflicts: unknown, fix: readonly number[], ask: readonly number[] = []): string[] {
  const prompts: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    const prompt = (JSON.parse(String(init?.body)) as { messages: { content: string }[] }).messages.at(-1)?.content ?? '';
    prompts.push(prompt);
    const content = JSON.stringify(prompt.includes('逐条判断') ? { fix, ask } : { conflicts });
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }));
  return prompts;
}

describe('写完一章后和前文核对', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('只改有前文原话作证、复核也认定的地方，其余一字不动', async () => {
    const prompts = stub(CONFLICTS, [1, 2, 3]);
    const result = await fixConflicts(llm, TEXT, source());
    expect(result.text).toBe('苏青禾留在鹤鸣上房记账，没有出门。\n赵虎把左掌缩回怀里，左掌还在抖。\n更夫蔡六顺敲了两下梆子。');
    expect(result.fixes).toHaveLength(3);
    expect(prompts).toHaveLength(2);
    // 证据查无此话的、编号不存在的，不会交给复核
    expect(prompts[1]).not.toContain('编的证据');
    expect(prompts[1]).not.toContain('【5】');
    expect(prompts[0]).not.toContain('后文的事');
  });

  it('同一句改几处时只在这句里换；词在句里出现两次、分不清是谁的，就不改', async () => {
    const prior = '宋砚秋是个男人，他坐在案后。';
    const from = (n: number, word: string): unknown => ({ n, before: prior, why: '宋砚秋是男的', from: word, to: word.replace('她', '他') });
    const run = async (text: string, conflicts: unknown[]): Promise<string> => {
      stub(conflicts, conflicts.map((_, i) => i + 1));
      return (await fixConflicts(llm, text, source({ priorChapters: [chapter(1, prior)] }))).text;
    };
    // 前一句的「她把」是苏青禾，不能碰
    expect(await run('苏青禾说她把帕子合上了。宋砚秋抬头，她把铁镇纸推开，她的手很稳。', [from(2, '她把铁'), from(2, '她的手'), from(2, '她把')]))
      .toBe('苏青禾说她把帕子合上了。宋砚秋抬头，他把铁镇纸推开，他的手很稳。');
    const unclear = '苏青禾说她先走，宋砚秋点头，她没拦。';
    expect(await run(unclear, [from(1, '她')])).toBe(unclear);
  });

  it('没查出问题就不用复核', async () => {
    const prompts = stub([], []);
    expect(await fixConflicts(llm, TEXT, source())).toEqual({ text: TEXT, fixes: [], doubts: [] });
    expect(prompts).toHaveLength(1);
  });

  it('第一章没有前文，就和自己前半章对；只认写在前面的话', async () => {
    const text = '他看出破绽在腋下。\n铁刀直奔手腕外侧那半寸破绽。';
    const early = { n: 2, before: '他看出破绽在腋下', why: '破绽在腋下', from: '手腕外侧', to: '腋下' };
    const late = { n: 1, before: '铁刀直奔手腕外侧', why: '反过来作证', from: '腋下', to: '手腕' };
    stub([early, late], [1, 2]);
    const result = await fixConflicts(llm, text, source({ chapterNo: 1 }));
    expect(result.text).toBe('他看出破绽在腋下。\n铁刀直奔腋下那半寸破绽。');
    expect(result.fixes).toHaveLength(1);
  });

  it('复核拿不准的不改正文，记下原句留给作者；作者改掉那句，提醒就没了', async () => {
    stub(CONFLICTS, [1], [2]);
    const { text, fixes, doubts } = await fixConflicts(llm, TEXT, source());
    expect(fixes).toHaveLength(1);
    expect(doubts).toEqual([{ quote: '赵虎把右掌缩回怀里，右掌还在抖。', why: '伤在左掌' }]);
    const saved = { ...chapter(2, text), factDoubts: [...doubts] };
    expect(parseChapterItem(saved)?.factDoubts).toEqual(doubts);
    expect(openFactDoubts(saved)).toHaveLength(1);
    expect(openFactDoubts({ ...saved, content: text.replaceAll('右掌', '左掌') })).toEqual([]);
    // 续写时前半章的提醒还在，整章重写就换新的
    expect(factDoubtsAfterWriting('continue', saved)).toEqual(doubts);
    expect(factDoubtsAfterWriting('expand', saved)).toEqual([]);
  });

  it('本章自己写的两个人数打架，不照先写的改，只提醒；和前文对不上的数目照改', async () => {
    const text = '帘后走出八个人，领头的是孟长庚。\n八个护院，外加一个孟长庚，全钉在霜上。';
    const conflict = { n: 2, before: '帘后走出八个人，领头的是孟长庚', why: '孟长庚就在八人里', from: '八个护院', to: '七个护院' };
    stub([conflict], [1]);
    const own = await fixConflicts(llm, text, source());
    expect(own.text).toBe(text);
    expect(own.doubts).toEqual([{ quote: '八个护院，外加一个孟长庚，全钉在霜上。', why: '孟长庚就在八人里' }]);
    stub([{ ...conflict, before: '裕丰雇了七个护院' }], [1]);
    const prior = await fixConflicts(llm, text, source({ priorChapters: [chapter(1, '裕丰雇了七个护院。')] }));
    expect(prior.text).toContain('七个护院，外加');
  });

  it('重写中间的章节时，不拿记到后面的账本去核对', async () => {
    const prompts = stub([], []);
    await fixConflicts(llm, TEXT, source({ storyLedger: ledger(5) }));
    await fixConflicts(llm, TEXT, source({ storyLedger: ledger(1) }));
    expect(prompts.map((p) => p.includes('断了腿'))).toEqual([false, true]);
  });
});
