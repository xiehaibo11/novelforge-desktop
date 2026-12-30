import { describe, expect, it } from 'vitest';
import { buildAvoidRepeatNote, findOverusedPhrases } from '@shared/bookRepetition';
import type { ChapterItem } from '@shared/types';
import { SAMPLE_CHAPTER, SAMPLE_CHARACTERS } from './writer/fixtures';

const setting = {
  project: { title: '测试书', premise: '林默在诛仙大殿求生', goldenFinger: '热更新面板' },
  characters: SAMPLE_CHARACTERS,
};
const FILLER = ['雨点砸在瓦上', '他翻开账本', '灶火快灭了', '门外有人咳嗽', '船靠了岸', '狗叫了两声'];
const chapterOf = (i: number, extra: string): ChapterItem => ({
  ...SAMPLE_CHAPTER, id: `c${i}`, chapterNo: i + 1, content: `${FILLER[i]}。${extra}`,
});

describe('全书重复说法', () => {
  const book = FILLER.map((_, i) =>
    chapterOf(i, i < 5 ? '林默没说话，喉结滚了两下。诛仙大殿里，玄霄子喝道：“就凭你，也配谈条件？”' : '天亮了。'));

  it('找出跨章反复用的说法，人名和设定词不算，半截的不重复列', () => {
    const phrases = findOverusedPhrases(book, setting);
    expect(phrases).toContainEqual({ phrase: '喉结滚了两下', chapterCount: 5 });
    expect(phrases.map((p) => p.phrase)).toContain('配谈条件');
    expect(phrases.some((p) => /林默|玄霄子|诛仙大殿/.test(p.phrase))).toBe(false);
    expect(phrases.filter((p) => p.phrase.includes('喉结滚了'))).toHaveLength(1);
  });

  it('新书第 2 章起就能认出隔章照搬的长句，短词不算；角色卡台词说过一遍就提醒别再说', () => {
    const line = '“我刚打听到内门那边换了规矩。”她喉结滚了滚。';
    const early = [chapterOf(0, line), chapterOf(1, line)];
    const cards = [{ ...SAMPLE_CHARACTERS[0], catchphrase: '“先别硬碰，我刚打听到内门那边换了规矩。”' }, { ...SAMPLE_CHARACTERS[1], catchphrase: '莫急' }];
    expect(findOverusedPhrases(early, setting).map((p) => p.phrase)).toEqual(['我刚打听到内门那边换了规矩']);
    const note = buildAvoidRepeatNote(early.slice(0, 1), { ...setting, characters: cards });
    expect(note).toContain('本章不要再说第二遍：我刚打听到内门那边换了规矩');
    expect(note).not.toContain('莫急');
  });

  it('不足 4 章不下「用滥」的结论；提醒里带上滥用说法和最近几章结尾', () => {
    expect(findOverusedPhrases(book.slice(0, 3), setting)).toEqual([]);
    const note = buildAvoidRepeatNote(book, setting);
    expect(note).toContain('喉结滚了两下');
    expect(note).toContain('第6章「');
    expect(note).toContain('天亮了。');
  });
});
