import { describe, expect, it } from 'vitest';
import {
  AVAILABLE_STYLE_TAGS,
  BOOK_TAG_GROUPS,
  BOOK_TYPE_DETAILS,
  FANQIE_CATEGORIES,
  bookStartStyles,
  buildBookStartPrompt,
  splitTagText,
} from '@shared/constants';
import { matchGenreSkills } from '@shared/writerSkills/resolve';

describe('开书选择器的选项', () => {
  it('番茄分类表里的每个类型都有细分和推荐标签，没有多出来的类型', () => {
    const names = FANQIE_CATEGORIES.map((c) => c.name);
    expect(Object.keys(BOOK_TYPE_DETAILS).sort()).toEqual([...names].sort());
    for (const name of names) {
      const detail = BOOK_TYPE_DETAILS[name];
      expect(detail.subtypes.length).toBeGreaterThanOrEqual(5);
      expect(detail.tags.length).toBeGreaterThanOrEqual(5);
      expect(new Set(detail.subtypes).size).toBe(detail.subtypes.length);
      expect(new Set(detail.tags).size).toBe(detail.tags.length);
    }
  });

  it('选了类型就带得出对应题材的写作技能（同人衍生除外，它没有专门的题材技能）', () => {
    for (const c of FANQIE_CATEGORIES) {
      if (c.name.endsWith('衍生')) continue;
      expect(matchGenreSkills([c.name]).length, c.name).toBeGreaterThan(0);
    }
  });

  it('老的风格标签都还在分组里，名字没改；同一个标签不出现在两个组', () => {
    const grouped = BOOK_TAG_GROUPS.flatMap((g) => g.tags);
    expect(new Set(grouped).size).toBe(grouped.length);
    for (const tag of AVAILABLE_STYLE_TAGS) expect(grouped).toContain(tag);
    expect(grouped.length).toBeGreaterThan(AVAILABLE_STYLE_TAGS.length * 2);
  });

  it('选择拼成开场白：选了什么写什么，没选的不出现，标签去重', () => {
    const prompt = buildBookStartPrompt({
      channel: 'male',
      type: '东方仙侠',
      subtype: ' 凡人修仙 ',
      tags: ['杀伐果断', '慢热', '杀伐果断', ''],
    });
    expect(prompt).toContain('频道：男频');
    expect(prompt).toContain('类型：东方仙侠');
    expect(prompt).toContain('细分：凡人修仙');
    expect(prompt).toContain('标签：杀伐果断、慢热');
    expect(prompt).toContain('风格标签就用这几个：东方仙侠、凡人修仙、杀伐果断、慢热。');

    const bare = buildBookStartPrompt({ channel: 'female', tags: [] });
    expect(bare).toContain('频道：女频');
    expect(bare).not.toMatch(/类型：|细分：|标签：|风格标签/);
    expect(bookStartStyles({ channel: 'female', tags: [] })).toEqual([]);
  });

  it('自己填的标签按逗号、顿号、空格拆开', () => {
    expect(splitTagText('苟道，种田、 养成 ,, 慢热')).toEqual(['苟道', '种田', '养成', '慢热']);
    expect(splitTagText('   ')).toEqual([]);
  });
});
