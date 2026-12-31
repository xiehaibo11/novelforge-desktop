import { describe, expect, it } from 'vitest';
import type { WriterProgressEvent } from '@shared/types';
import { liveChapterText, replaceWith, resumeChapterId } from '../../src/renderer/components/writerStudio/writerStudioHelpers';
import { SAMPLE_CHAPTER } from './fixtures';

it('打开一本书先看写到的那一章；还没动笔就看第 1 章', () => {
  const chapter = (id: string, content: string) => ({ ...SAMPLE_CHAPTER, id, content });
  expect(resumeChapterId([chapter('1', '正文'), chapter('2', '半章'), chapter('3', ' '), chapter('4', '')])).toBe('2');
  expect(resumeChapterId([chapter('1', ''), chapter('2', '')])).toBe('1');
  expect(resumeChapterId([])).toBeNull();
});

describe('AI 在后台写，作者看别的章', () => {
  it('只替换一章：排队等到的最新列表里，别的章刚存的内容不会被盖回去', () => {
    const [a, b] = [{ ...SAMPLE_CHAPTER, id: 'a' }, { ...SAMPLE_CHAPTER, id: 'b' }];
    const afterAuthorSaved = replaceWith({ ...a, content: '作者改的' })([a, b]);
    expect(replaceWith({ ...b, content: 'AI 写的' })(afterAuthorSaved).map((c) => c.content)).toEqual(['作者改的', 'AI 写的']);
  });

  it('切回正在写的章：续写接在原文后面，重写只显示新写的', () => {
    const progress: WriterProgressEvent = {
      chapterId: 'a', mode: 'continue', stageIndex: 1, totalStages: 4, stageTitle: '', accumulatedChars: 2, targetWords: 4000, partialText: '新写的',
    };
    expect(liveChapterText(progress, '原文\n')).toBe('原文\n\n新写的');
    expect(liveChapterText({ ...progress, mode: 'expand' }, '')).toBe('新写的');
  });
});
