import { describe, expect, it } from 'vitest';
import { formatChapterTitle, isDuplicateChapterTitle, isPlaceholderChapterTitle } from '@shared/chapterTitle';

describe('章节标题格式', () => {
  it('按章节号统一序号前缀，纠正 AI 写错的序号', () => {
    expect(formatChapterTitle(4, '第五章 风起赤岩府')).toBe('第4章：风起赤岩府');
    expect(formatChapterTitle(4, '第4章：风起赤岩府')).toBe('第4章：风起赤岩府');
    expect(formatChapterTitle(4, '风起赤岩府')).toBe('第4章：风起赤岩府');
    expect(formatChapterTitle(4, '第4章')).toBe('第4章：新章节待拟标题');
  });

  it('不把以「第X回/节」开头的正文标题当成序号', () => {
    expect(formatChapterTitle(7, '第一回合')).toBe('第7章：第一回合');
    expect(formatChapterTitle(7, '第三节课的秘密')).toBe('第7章：第三节课的秘密');
    expect(formatChapterTitle(7, '第五章暗流')).toBe('第7章：暗流');
    expect(formatChapterTitle(7, '第3回 夜袭')).toBe('第7章：夜袭');
    expect(formatChapterTitle(7, '第3节')).toBe('第7章：新章节待拟标题');
  });

  it('识别还没定标题的章', () => {
    expect(isPlaceholderChapterTitle('第4章：新章节待拟标题')).toBe(true);
    expect(isPlaceholderChapterTitle('第4章')).toBe(true);
    expect(isPlaceholderChapterTitle('第3章：借火点炮仗，一丸炸穿一品坊')).toBe(false);
  });

  it('认得出和别的章撞标题的套路细纲', () => {
    const chapters = [{ id: 'a', title: '第19章：同一个标题' }, { id: 'b', title: '第21章：同一个标题' }, { id: 'c', title: '第22章：独一份' }];
    expect(isDuplicateChapterTitle(chapters[1], chapters)).toBe(true);
    expect(isDuplicateChapterTitle(chapters[2], chapters)).toBe(false);
    // 几章都还没定标题：不算撞车，作者在里面先写的细纲要留着
    const blanks = [{ id: 'a', title: '第4章：新章节待拟标题' }, { id: 'b', title: '第5章：新章节待拟标题' }];
    expect(isDuplicateChapterTitle(blanks[0], blanks)).toBe(false);
  });
});
