import { afterEach, describe, expect, it, vi } from 'vitest';
import { FanqieService } from '../../src/main/services/fanqieService';
import { createConfig } from './fixtures';

describe('FanqieService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('supports multi-page ranking pagination, category sub-ranking (side_info_bar), and public search (HTML stripping)', async () => {
    const requestedUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        requestedUrls.push(url);

        if (url.includes('new_category/book_list/v1')) {
          return new Response(
            JSON.stringify({
              code: 0,
              data: {
                has_more: 1,
                data: [
                  {
                    book_id: 'cat-257-1',
                    book_name: '这个游戏不对劲，我挖矿成神！',
                    category: '玄幻脑洞',
                    abstract: '职业打金人被迫在异界挖矿成神。',
                    score: '9.3',
                    read_count: '2165590',
                    creation_status: '1',
                    thumb_url: 'https://example.com/cover.jpg',
                    side_info_bar: {
                      side_info: [
                        { type: 'category', value: '玄幻脑洞' },
                        { type: 'creation_status', value: '连载中' },
                        { type: 'read_count', value: '216.6万人在读' },
                      ],
                    },
                  },
                ],
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        if (url.includes('search/search/v1')) {
          return new Response(
            JSON.stringify({
              code: 0,
              data: {
                has_more: true,
                ret_data: [
                  {
                    book_id: 'search-901',
                    title: '刘大壮<em>穿书</em>逆袭记',
                    author: '白云随风流',
                    category: '男频衍生',
                    abstract: '意外<em>穿书</em>靠智慧破局。',
                    add_bookshelf_count: '3453',
                    creation_status: '0',
                  },
                ],
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        const isSecondPage = url.includes('offset=2');
        return new Response(
          JSON.stringify({
            code: 0,
            data: {
              has_more: false,
              result: isSecondPage
                ? [
                    { book_id: 'p2-b', book_name: '第二页新书', author: '作者乙', category: '都市脑洞', abstract: '第二页内容', score: '9.2' },
                  ]
                : [
                    { book_id: 'p1-a', book_name: '第一页热书A', author: '作者甲', category: '悬疑脑洞', abstract: '第一页A', score: '9.6' },
                    { book_id: 'p1-b', book_name: '第一页热书B', author: '作者丙', category: '悬疑脑洞', abstract: '第一页B', score: '9.4' },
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

    // 1. Multi-page ranking
    const paged = await service.fetchRanking({
      mode: 'ranking',
      channel: 'featured',
      rankType: 'rising',
      limit: 2,
      pages: 2,
    });
    expect(paged.books.map((b) => b.bookId)).toEqual(['p1-a', 'p1-b', 'p2-b']);
    expect(paged.apiEndpoint).toContain('type=3');
    expect(paged.apiEndpoint).toContain('side_type=12');
    expect(paged.categoryStats?.[0]).toEqual({ name: '悬疑脑洞', count: 2 });

    // 2. Category sub-ranking
    const catRes = await service.fetchRanking({
      mode: 'category',
      channel: 'male',
      rankType: 'read',
      categoryId: '257',
      limit: 10,
    });
    expect(catRes.mode).toBe('category');
    expect(catRes.hasMore).toBe(true);
    expect(catRes.books[0].title).toBe('这个游戏不对劲，我挖矿成神！');
    expect(catRes.books[0].readCountText).toBe('216.6万人在读');
    expect(catRes.books[0].coverUrl).toBe('https://example.com/cover.jpg');

    // 3. Public keyword search with HTML highlight stripping
    const searchRes = await service.fetchRanking({
      mode: 'search',
      channel: 'male',
      rankType: 'read',
      keyword: '穿书',
      limit: 10,
    });
    expect(searchRes.mode).toBe('search');
    expect(searchRes.books[0].title).toBe('刘大壮穿书逆袭记');
    expect(searchRes.books[0].abstract).toBe('意外穿书靠智慧破局。');
    expect(searchRes.books[0].addBookshelfCount).toBe(3453);
  });

  it('uses server offset in search pagination, preserves partial live pages on later-page error, and ignores non-numeric sub_info', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes('search/search/v1')) {
          return new Response(
            JSON.stringify({
              code: 0,
              data: {
                has_more: true,
                offset: 10,
                ret_data: [
                  {
                    book_id: 's-1',
                    title: '搜书第一条',
                    author: '作者',
                    category: '悬疑',
                    abstract: '简介',
                    sub_info: '连载中',
                    read_count: '54000',
                  },
                ],
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        if (url.includes('offset=20')) {
          throw new Error('Page 2 timeout');
        }
        return new Response(
          JSON.stringify({
            code: 0,
            data: {
              has_more: false,
              result: Array.from({ length: 20 }, (_, i) => ({
                book_id: `live-p1-${i + 1}`,
                book_name: `第一页书${i + 1}`,
                author: '测试作者',
                category: '都市脑洞',
                abstract: '测试简介',
                score: '9.4',
              })),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const service = new FanqieService(async () => createConfig({ enableOfflineFallback: true }), {
      maxRetries: 0,
      retryBaseDelayMs: 0,
    });

    // Search mode with limit=30 must respect server data.offset=10 rather than jumping to 30
    const searchRes = await service.fetchRanking({
      mode: 'search',
      channel: 'male',
      rankType: 'read',
      keyword: '规则',
      limit: 30,
      pages: 1,
    });
    expect(searchRes.nextOffset).toBe(10);
    // Non-numeric sub_info "连载中" must not become "连载中人在读"
    expect(searchRes.books[0].readCountText).toBe('5.4万人在读');

    // Page 1 succeeds (20 items), page 2 fails -> keep live page 1 instead of falling back to offline snapshot
    const partialRes = await service.fetchRanking({
      mode: 'ranking',
      channel: 'male',
      rankType: 'read',
      limit: 20,
      pages: 2,
      offset: 0,
    });
    expect(partialRes.source).toBe('live-api');
    expect(partialRes.books).toHaveLength(20);
    expect(partialRes.warning).toContain('保留前 1 页');

    // Appended page offset=30 labels rank starting at #31
    const page2OffsetRes = await service.fetchRanking({
      mode: 'ranking',
      channel: 'male',
      rankType: 'hot',
      limit: 20,
      pages: 1,
      offset: 30,
    });
    expect(page2OffsetRes.books[0].rankPosition).toBe(31);
    expect(page2OffsetRes.books[0].matchedSources?.[0]).toContain('#31');
  });
});
