import { afterEach, describe, expect, it, vi } from 'vitest';
import { FanqieService } from '../../src/main/services/fanqieService';
import { createConfig } from './fixtures';

describe('FanqieService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('recommends similar and complementary fusion companion books for a selected seed novel', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes('new_category/book_list/v1')) {
          return new Response(
            JSON.stringify({
              code: 0,
              data: {
                has_more: 0,
                data: [
                  {
                    book_id: '7665193065501445145',
                    book_name: '神通者',
                    author: '天蚕土豆',
                    category: '架空',
                    tags: ['架空', '东方玄幻'],
                    abstract: '主书本身，应自动排除。',
                    score: '9.5',
                  },
                  {
                    book_id: 'xh-sim-1',
                    book_name: '太古异骨：我以神通镇九霄',
                    author: '玄幻作者A',
                    category: '东方玄幻',
                    tags: ['架空', '东方玄幻', '神通'],
                    abstract: '少年觉醒太古异骨，铭刻万千神通镇压诸天邪魔。',
                    score: '9.4',
                    read_count: '1520000',
                  },
                  {
                    book_id: 'xh-sim-2',
                    book_name: '山海斩妖司：从凡骨修成无上法身',
                    author: '玄幻作者B',
                    category: '传统玄幻',
                    tags: ['传统玄幻', '东方玄幻'],
                    abstract: '架空乱世妖魔横行，少年炼骨成道一路镇魔。',
                    score: '9.2',
                    read_count: '980000',
                  },
                  {
                    book_id: 'cross-susp-1',
                    book_name: '永夜怪谈：我靠红笔批改诡异守则',
                    author: '跨界作者C',
                    category: '悬疑脑洞',
                    tags: ['悬疑脑洞', '规则怪谈'],
                    abstract: '恐怖规则降临，主角靠逻辑漏洞反杀鬼怪。',
                    score: '9.3',
                    read_count: '1200000',
                  },
                ],
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        return new Response(
          JSON.stringify({
            code: 0,
            data: {
              ret_data: [
                {
                  book_id: 'search-xh-3',
                  title: '万古神通榜：开局铭刻雷火骨',
                  author: '搜书作者D',
                  category: '玄幻脑洞',
                  tags: ['东方玄幻', '神通'],
                  abstract: '体生雷火异骨，执掌风雷伟力。',
                  score: '9.1',
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const service = new FanqieService(async () => createConfig(), {
      maxRetries: 0,
      retryBaseDelayMs: 0,
    });

    const res = await service.recommendFusionCompanions(
      {
        seedBook: {
          bookId: '7665193065501445145',
          title: '神通者',
          author: '天蚕土豆',
          category: '架空',
          tags: ['架空', '东方玄幻'],
          abstract: '世间生灵，体生异骨，可铭刻承载诸多灵妙之法，执掌伟力，化火引风，镇魔囚神。',
        },
        limit: 6,
      },
      new Set(['xh-sim-1']),
    );

    expect(res.source).toBe('live-api');
    expect(res.recommendations.length).toBeGreaterThanOrEqual(4);
    // Seed book itself must never appear in recommendations
    expect(res.recommendations.some((r) => r.book.bookId === '7665193065501445145')).toBe(false);
    // Top match should be same-genre东方玄幻 with highest matchScore and alreadyDeconstructed flagged
    expect(res.recommendations[0].book.bookId).toBe('xh-sim-1');
    expect(res.recommendations[0].matchKind).toBe('same-genre');
    expect(res.recommendations[0].alreadyDeconstructed).toBe(true);
    expect(res.recommendations[0].matchScore).toBeGreaterThanOrEqual(85);
    expect(res.recommendations[0].reason).toContain('神通者');
    // Cross-genre pick should also be included cleanly
    expect(res.recommendations.some((r) => r.matchKind === 'cross-genre')).toBe(true);
  });
});
