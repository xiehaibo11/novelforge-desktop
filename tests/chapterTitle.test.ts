import { describe, expect, it } from 'vitest';
import {
  buildTitleVarietyHint,
  CHAPTER_TITLE_RULES,
  diagnoseChapterTitle,
  formatChapterTitle,
  isDuplicateChapterTitle,
  isPlaceholderChapterTitle,
  sanitizeChapterTitleBody,
} from '@shared/chapterTitle';

describe('章节标题格式与合规门禁', () => {
  it('按章节号统一序号前缀，纠正 AI 写错的序号并清洗违规标点', () => {
    expect(formatChapterTitle(4, '第五章 风起赤岩府')).toBe('第4章：风起赤岩府');
    expect(formatChapterTitle(4, '第4章：风起赤岩府')).toBe('第4章：风起赤岩府');
    expect(formatChapterTitle(4, '风起赤岩府')).toBe('第4章：风起赤岩府');
    expect(formatChapterTitle(4, '第4章')).toBe('第4章：新章节待拟标题');
    expect(sanitizeChapterTitleBody('第2章：半夜凿船带钱了吗？')).toBe('半夜凿船带钱了吗');
    expect(sanitizeChapterTitleBody('第3章：「九曲渡·断桩起秤！」')).toBe('九曲渡断桩起秤');
    expect(formatChapterTitle(3, '第3章：「九曲渡·断桩起秤！」')).toBe('第3章：九曲渡断桩起秤');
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

  it('diagnoseChapterTitle 精准拦截截图同款低质/违规标题，放行高质量纯汉字短题', () => {
    expect(diagnoseChapterTitle('第1章：九曲渡断桩起秤')).toEqual([]);
    expect(diagnoseChapterTitle('第3章：夜袭水门破十八重')).toEqual([]);

    expect(diagnoseChapterTitle('第6章')).toEqual(['章节标题尚未正式拟定']);

    const badQuestion = diagnoseChapterTitle('第2章：半夜凿船带钱了吗？');
    expect(badQuestion).toContain('章节标题含违规标点或特殊符号，请使用纯汉字');
    expect(badQuestion).toContain('章节标题偏口水反问，缺乏网文张力与质感');

    const badTrivial = diagnoseChapterTitle('第5章：给龟壳包圈铁边');
    expect(badTrivial).toContain('章节标题流于套路或琐碎，请提炼本章核心冲突与悬念');

    const badLongCliche = diagnoseChapterTitle('第8章：考核场暗设门槛，我偏在众目睽睽下刷新上限');
    expect(badLongCliche).toContain('章节标题含违规标点或特殊符号，请使用纯汉字');
    expect(badLongCliche).toContain('章节标题字数不合规（建议 4–10 个纯汉字，不超过 12 字）');
    expect(badLongCliche).toContain('章节标题流于套路或琐碎，请提炼本章核心冲突与悬念');
  });

  it('标题规范要求 4–10 字纯汉字且防逗号对仗与口水反问传染', () => {
    expect(CHAPTER_TITLE_RULES).toContain('4–10 字');
    expect(CHAPTER_TITLE_RULES).toContain('严禁写“前半句做A，后半句破B”');
    expect(CHAPTER_TITLE_RULES).toContain('纯汉字');

    const coupletWarn = buildTitleVarietyHint([
      '第44章：枯井血光逼回程，白榆渡补石过关',
      '第45章：夜潜苍山红霜渠，一凿松榫惊井底',
    ]);
    expect(coupletWarn).toContain('严禁再出现逗号');
    expect(coupletWarn).toContain('4–9 字以内');

    const punctWarn = buildTitleVarietyHint(['第1章：九曲渡断桩起秤', '第2章：半夜凿船带钱了吗？']);
    expect(punctWarn).toContain('标题纠偏硬要求');
    expect(punctWarn).toContain('纯汉字');

    const normalHint = buildTitleVarietyHint(['第44章：枯井透血光', '第45章：夜潜红霜渠']);
    expect(normalHint).not.toContain('严禁再出现逗号');
    expect(normalHint).toContain('换一种完全不同的');
  });
});
