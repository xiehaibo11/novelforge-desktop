import { afterEach, describe, expect, it, vi } from 'vitest';
import { FanqieService } from '../../src/main/services/fanqieService';
import { createConfig } from './fixtures';

describe('FanqieService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('aggregates multiple public ranking & category APIs with deduplication, crossover sorting, and trend stats', async () => {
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
                    book_id: 'shared-100',
                    book_name: '双榜霸榜神作',
                    category: '悬疑脑洞',
                    abstract: '更完整的悬疑规则怪谈简介，用于测试合并保留更丰富元数据。',
                    score: '9.8',
                    read_count: '2600000',
                    creation_status: '1',
                  },
                  {
                    book_id: 'cat-only-200',
                    book_name: '分类独有黑马',
                    author: '黑马作者',
                    category: '悬疑脑洞',
                    abstract: '分类榜独有作品。',
                    score: '9.1',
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
              has_more: false,
              result: [
                {
                  book_id: 'rank-only-101',
                  book_name: '榜单第一但仅单榜',
                  author: '单榜作者',
                  category: '都市脑洞',
                  abstract: '仅在阅读榜出现。',
                  score: '9.4',
                },
                {
                  book_id: 'shared-100',
                  book_name: '双榜霸榜神作',
                  author: '真名大神',
                  category: '悬疑脑洞',
                  abstract: '简短简介',
                  score: '9.5',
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

    const batch = await service.fetchAllPublicApis({
      channels: ['male'],
      rankTypes: ['read'],
      categoryIds: ['539'],
      pagesPerSource: 1,
      limitPerPage: 20,
    });

    expect(batch.sourceReports).toHaveLength(2);
    expect(batch.rawTotalCount).toBe(4);
    expect(batch.uniqueCount).toBe(3);
    // Crossover book appearing in both ranking & category should sort #1 and merge metadata
    expect(batch.books[0].bookId).toBe('shared-100');
    expect(batch.books[0].matchedSources?.length).toBe(2);
    expect(batch.books[0].author).toBe('真名大神');
    expect(batch.books[0].score).toBe(9.8);
    expect(batch.books[0].abstract).toContain('更完整的悬疑规则怪谈简介');
    expect(batch.categoryStats[0]).toEqual({ name: '悬疑脑洞', count: 2 });
  });
});
