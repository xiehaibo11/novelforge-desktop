import { describe, expect, it } from 'vitest';
import { inferDeAiGenreProfile } from '@shared/deAiGenre';

describe('去 AI 味题材语感按本书标签自动选择', () => {
  it('按题材标签选语感，题材类优先于搞笑，认不出题材时用通用网文', () => {
    expect(inferDeAiGenreProfile(['玄幻升级', '杀伐果断', '底牌反杀'])).toBe('xuanhuan');
    expect(inferDeAiGenreProfile(['搞笑', '玄幻'])).toBe('xuanhuan');
    expect(inferDeAiGenreProfile(['规则怪谈'])).toBe('suspense');
    expect(inferDeAiGenreProfile(['追妻火葬场'])).toBe('romance');
    expect(inferDeAiGenreProfile(['都市逆袭'])).toBe('urban');
    expect(inferDeAiGenreProfile(['沙雕吐槽'])).toBe('comedy');
    expect(inferDeAiGenreProfile(['末世囤货'])).toBe('general');
    expect(inferDeAiGenreProfile([])).toBe('general');
  });
});
