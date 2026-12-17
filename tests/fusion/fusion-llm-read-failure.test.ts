import { describe, expect, it } from 'vitest';
import { DEFAULT_FUSION_WEIGHTS, DEFAULT_PROJECT, DEFAULT_STYLE_TAGS } from '@shared/constants';
import type { DeconstructedBook } from '@shared/types';
import { FusionService } from '../../src/main/services/fusionService';
import { createUnconfiguredLlm } from './fixtures';

describe('generateFusion with unreadable LLM settings (C6)', () => {
  it('falls back to the local engine with a warning instead of throwing', async () => {
    const offline = new FusionService(async () => createUnconfiguredLlm());
    const source: DeconstructedBook = await offline.deconstructBook({
      book: {
        bookId: 'src-c6',
        title: '《开局给天道提PR》',
        author: '作者A',
        category: '玄幻脑洞',
        tags: ['程序员'],
        abstract: '程序员用源码热更新终端修仙打脸。',
      },
      useLlm: false,
    });

    const service = new FusionService(async () => {
      throw new Error('settings.json 读取失败');
    });
    const blueprint = await service.generateFusion(
      {
        sourceIds: [source.id],
        projectTitle: DEFAULT_PROJECT.title,
        premise: DEFAULT_PROJECT.premise,
        styles: DEFAULT_STYLE_TAGS,
        weights: DEFAULT_FUSION_WEIGHTS,
        useLlm: true,
      },
      [source],
    );

    expect(blueprint.mode).toBe('local');
    expect(blueprint.warning).toContain('读取大模型设置失败');
    expect(blueprint.recommendedTitles.length).toBeGreaterThanOrEqual(1);
  });
});
