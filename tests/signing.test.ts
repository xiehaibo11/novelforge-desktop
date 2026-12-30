import { describe, expect, it } from 'vitest';
import { checkSigningBasics, computeSigningProgress, isSigningMode, SIGNING_MODES } from '@shared/signing';
import type { ChapterItem } from '@shared/types';

function chapter(no: number, title: string, content: string): ChapterItem {
  return {
    id: `c${no}`,
    chapterNo: no,
    title,
    outlineHook: '',
    outlineConflict: '',
    outlinePayoff: '',
    memeLine: '',
    content,
    status: 'draft',
    updatedAt: '2026-12-17T00:00:00.000Z',
  };
}

describe('签约进度', () => {
  it('连载签约按 2万/5万/8万 三档计算，并估算还要写几章', () => {
    const t = SIGNING_MODES.lianzai.thresholds;
    expect(computeSigningProgress(16852, 4213, t)).toMatchObject({ reachedTier: 0, nextThreshold: 20000, remaining: 3148, chaptersToNext: 1 });
    expect(computeSigningProgress(20000, 4000, t)).toMatchObject({ reachedTier: 1, nextThreshold: 50000 });
    expect(computeSigningProgress(85000, 4000, t)).toMatchObject({ reachedTier: 3, nextThreshold: null, remaining: 0, chaptersToNext: 0 });
  });

  it('完本签约只有一档：15 万字', () => {
    expect(computeSigningProgress(16852, 4213, SIGNING_MODES['wanben-15'].thresholds)).toMatchObject({
      reachedTier: 0,
      nextThreshold: 150000,
      chaptersToNext: 32,
    });
  });
});

describe('签约前基础体检', () => {
  it('查出占位标题、序号错位、空章和没分段的大段', () => {
    const items = checkSigningBasics(
      [
        chapter(1, '第1章：退婚', '短段落。\n又一段。'),
        chapter(2, '第3章：抬棺', '字'.repeat(600)),
        chapter(3, '第3章：新章节待拟标题', ''),
      ],
      12000,
      'lianzai',
    );
    const status = Object.fromEntries(items.map((i) => [i.id, i.status]));
    expect(status).toEqual({ words: 'fail', titles: 'fail', numbering: 'fail', empty: 'warn', paragraphs: 'fail' });
    expect(items.find((i) => i.id === 'numbering')?.detail).toContain('第2章');
  });

  it('全部合规时都通过', () => {
    const items = checkSigningBasics([chapter(1, '第1章：退婚', '一段。\n两段。')], 21000, 'lianzai');
    expect(items.every((i) => i.status === 'pass')).toBe(true);
  });

  it('完本签约多出「写到结局」「封面书名」两项需自己确认', () => {
    const items = checkSigningBasics([chapter(1, '第1章：退婚', '一段。')], 160000, 'wanben-15');
    expect(items.find((i) => i.id === 'words')?.status).toBe('pass');
    expect(items.filter((i) => i.status === 'warn').map((i) => i.id)).toEqual(['ending', 'cover']);
  });

  it('半连载签约要 30 万字，但不要求写到结局', () => {
    expect(isSigningMode('banlianzai')).toBe(true);
    expect(isSigningMode('toString')).toBe(false);
    const items = checkSigningBasics([chapter(1, '第1章：退婚', '一段。')], 160000, 'banlianzai');
    expect(items.find((i) => i.id === 'words')?.status).toBe('fail');
    expect(items.filter((i) => i.status === 'warn').map((i) => i.id)).toEqual(['cover']);
  });
});
