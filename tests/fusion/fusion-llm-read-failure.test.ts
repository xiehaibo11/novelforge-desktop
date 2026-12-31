import { describe, expect, it } from 'vitest';
import { DEFAULT_FUSION_WEIGHTS, DEFAULT_PROJECT, DEFAULT_STYLE_TAGS } from '@shared/constants';
import type { DeconstructedBook } from '@shared/types';
import { FusionService } from '../../src/main/services/fusionService';
import { createUnconfiguredLlm, localScaffold } from './fixtures';

describe('generateFusion with unreadable LLM settings (C6)', () => {
  it('读不到大模型设置就照实报错，不拿本地蓝图顶替', async () => {
    const offline = localScaffold;
    const source: DeconstructedBook = await offline.deconstructBook({
      book: {
        bookId: 'src-c6',
        title: '《开局给天道提PR》',
        author: '作者A',
        category: '玄幻脑洞',
        tags: ['程序员'],
        abstract: '程序员用源码热更新终端修仙打脸。',
      },
    });

    const service = new FusionService(async () => {
      throw new Error('settings.json 读取失败');
    });
    const req = {
      sourceIds: [source.id],
      projectTitle: DEFAULT_PROJECT.title,
      premise: DEFAULT_PROJECT.premise,
      styles: DEFAULT_STYLE_TAGS,
      weights: DEFAULT_FUSION_WEIGHTS,
    };
    await expect(service.generateFusion(req, [source])).rejects.toThrow('settings.json 读取失败');
    await expect(new FusionService(async () => createUnconfiguredLlm()).generateFusion(req, [source])).rejects.toThrow('还没接入 AI');
    await expect(new FusionService(async () => createUnconfiguredLlm()).deconstructBook({ book: { bookId: 'x', title: '书', author: '', category: '玄幻', tags: [], abstract: '' } }))
      .rejects.toThrow('还没接入 AI');
  });
});
