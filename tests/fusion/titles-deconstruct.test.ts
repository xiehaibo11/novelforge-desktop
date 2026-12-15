import fs from 'node:fs/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PROJECT,
  DEFAULT_STYLE_TAGS,
} from '@shared/constants';
import { FusionService } from '../../src/main/services/fusionService';
import { createUnconfiguredLlm } from './fixtures';

describe('FusionService', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('generates 6-8 punchy coder-isekai titles locally with hook scores and reasons', async () => {
    const service = new FusionService(async () => createUnconfiguredLlm());
    const ideas = await service.generateTitles({
      premise: DEFAULT_PROJECT.premise,
      styles: DEFAULT_STYLE_TAGS,
      keywords: ['热更新', '天道PR', '屎山代码'],
      count: 8,
      useLlm: false,
    });

    expect(ideas).toHaveLength(8);
    expect(ideas[0].hookScore).toBeGreaterThanOrEqual(ideas[ideas.length - 1].hookScore);
    expect(ideas.every((item) => item.title.length > 6 && item.reason.length > 6)).toBe(true);
  });

  it('deconstructs a web novel locally with 4 pacing beats and bounded metrics', async () => {
    const service = new FusionService(async () => createUnconfiguredLlm());
    const result = await service.deconstructBook({
      book: {
        bookId: 'fq-test-001',
        title: '《让你写网文，没让你拿代码重构修仙界》',
        author: '键盘侠客',
        category: '玄幻脑洞',
        tags: ['程序员', '穿书', '搞笑'],
        abstract:
          '程序员穿进自己烂尾的修仙草稿，发现护山大阵是死循环，反手给天道提交热更新补丁，把高傲魔尊整到当场迪化。',
        sampleText:
          '“掌门，你这阵法内存泄漏了！”林默拍掉袖口灰尘，指着冒黑烟的阵盘乐了，“再跑两秒天道就得把你们宗门进程直接Kill掉！”',
      },
      useLlm: false,
    });

    expect(result.mode).toBe('local');
    expect(result.bookId).toBe('fq-test-001');
    expect(result.pacingBeats).toHaveLength(4);
    expect(result.comedyAndMemeTechniques.length).toBeGreaterThanOrEqual(3);
    expect(result.coreHook.length).toBeGreaterThan(20);
    expect(result.goldenFingerPattern.length).toBeGreaterThan(15);
    expect(result.dialogueRatio).toBeGreaterThanOrEqual(18);
    expect(result.dialogueRatio).toBeLessThanOrEqual(78);
    expect(result.conflictDensity).toBeGreaterThanOrEqual(48);
    expect(result.conflictDensity).toBeLessThanOrEqual(96);
  });
});
