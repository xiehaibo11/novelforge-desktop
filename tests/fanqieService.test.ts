import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, LEGACY_FANQIE_RANKING_URL } from '@shared/constants';
import type { FanqieApiConfig } from '@shared/types';
import { FanqieService } from '../src/main/services/fanqieService';

function createConfig(overrides: Partial<FanqieApiConfig> = {}): FanqieApiConfig {
  return {
    ...DEFAULT_SETTINGS.fanqie,
    minIntervalMs: 0,
    timeoutMs: 2000,
    ...overrides,
  };
}

describe('FanqieService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('decodes known Fanqie PUA glyphs and strips unmapped PUA / zero-width chars', () => {
    const service = new FanqieService(async () => createConfig());
    // 0xE3E8='0', 0xE3E9='1', 0xE3F2='的', 0xE3F4='是', 0xE888/0xF123 unmapped PUA
    const raw = `测试\uE3E8\uE3E9\uE3F2书\uE888\u200B名\uF123  与\uE3F4正文\uFEFF`;
    const decoded = service.decodeFanqiePuaText(raw);

    expect(decoded).toBe('测试01的书名 与是正文');
    expect(/[\uE000-\uF8FF]/.test(decoded)).toBe(false);
  });

  it('fetches live ranking, parses nested book_list JSON, caches for 3 min, and respects forceRefresh', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            book_list: [
              {
                book_info: {
                  book_id: 'live-777',
                  book_name: '《穿书修Bug\uE3E9\uE3E8\uE801》',
                  author: '热更狂魔',
                  category: '玄幻脑洞',
                  tags: ['程序员', '搞笑', '热更新'],
                  abstract: '穿进自己写的草稿修天道Bug。',
                  score: '9.5',
                  read_count: 1520000,
                  word_number: 820000,
                  creation_status: '1',
                },
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', mockFetch);

    const service = new FanqieService(async () => createConfig(), {
      maxRetries: 0,
      retryBaseDelayMs: 0,
    });

    const first = await service.fetchRanking({
      channel: 'male',
      rankType: 'read',
      limit: 10,
    });

    expect(first.source).toBe('live-api');
    expect(first.apiEndpoint).toContain('side_type=10');
    expect(first.apiEndpoint).toContain('type=1');
    expect(first.apiEndpoint).toContain('limit=10');
    expect(first.books).toHaveLength(1);
    expect(first.books[0].title).toBe('《穿书修Bug10》');
    expect(first.books[0].readCountText).toBe('152.0万人在读');
    expect(first.books[0].wordCountText).toBe('82.0万字');
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const cached = await service.fetchRanking({
      channel: 'male',
      rankType: 'read',
      limit: 10,
    });
    expect(cached.source).toBe('cached');
    expect(cached.books).toHaveLength(1);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const refreshed = await service.fetchRanking({
      channel: 'male',
      rankType: 'read',
      limit: 10,
      forceRefresh: true,
    });
    expect(refreshed.source).toBe('live-api');
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('falls back to rich offline snapshot across channels and rank types when live fetch fails', async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error('Network unreachable');
    });
    vi.stubGlobal('fetch', failingFetch);

    const service = new FanqieService(async () => createConfig({ enableOfflineFallback: true }), {
      maxRetries: 0,
      retryBaseDelayMs: 0,
    });

    const maleRead = await service.fetchRanking({ channel: 'male', rankType: 'read', limit: 20 });
    const femaleRead = await service.fetchRanking({ channel: 'female', rankType: 'read', limit: 20 });
    const maleComplete = await service.fetchRanking({ channel: 'male', rankType: 'complete', limit: 20 });

    expect(maleRead.source).toBe('offline-snapshot');
    expect(maleRead.warning).toBeTruthy();
    expect(maleRead.books.length).toBeGreaterThanOrEqual(8);
    expect(maleRead.books.every((b) => b.channel === 'male')).toBe(true);
    expect(maleRead.books.every((b) => b.sampleText && b.sampleText.length > 20)).toBe(true);

    expect(femaleRead.source).toBe('offline-snapshot');
    expect(femaleRead.books.length).toBeGreaterThanOrEqual(6);
    expect(femaleRead.books.every((b) => b.channel === 'female')).toBe(true);

    expect(maleComplete.source).toBe('offline-snapshot');
    expect(maleComplete.books[0].status).toBe('已完结');

    const distinctIds = new Set([
      ...maleRead.books.map((b) => b.bookId),
      ...femaleRead.books.map((b) => b.bookId),
    ]);
    expect(distinctIds.size).toBeGreaterThanOrEqual(14);
  });

  it('filters snapshot books by keyword across title, tags, category, and abstract', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('blocked html', { status: 403 })),
    );

    const service = new FanqieService(async () => createConfig({ enableOfflineFallback: true }), {
      maxRetries: 0,
      retryBaseDelayMs: 0,
    });

    const filtered = await service.fetchRanking({
      channel: 'male',
      rankType: 'read',
      keyword: '魔尊',
    });

    expect(filtered.source).toBe('offline-snapshot');
    expect(filtered.books.length).toBeGreaterThan(0);
    expect(
      filtered.books.every(
        (b) =>
          b.title.includes('魔尊') ||
          b.abstract.includes('魔尊') ||
          b.tags.some((t) => t.includes('魔尊')),
      ),
    ).toBe(true);
  });

  it('throws an error when offline fallback is disabled and live fetch fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('ECONNREFUSED');
      }),
    );

    const service = new FanqieService(async () => createConfig({ enableOfflineFallback: false }), {
      maxRetries: 0,
      retryBaseDelayMs: 0,
    });

    await expect(
      service.fetchRanking({ channel: 'male', rankType: 'hot' }),
    ).rejects.toThrow(/番茄榜单抓取失败/);
  });

  it('parses real Fanqie SDK data.result payload with category_v2, hot fallback, and maps female/complete & legacy URL correctly', async () => {
    const requestedUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        requestedUrls.push(String(input));
        return new Response(
          JSON.stringify({
            code: 0,
            data: {
              channel_id: '94349548855',
              result: [
                {
                  book_id: '7617740782291651646',
                  book_name: '骇夜：我在恐怖游戏里暴富',
                  author: '阿一不是阿二',
                  category: '灵异,无女主',
                  category_v2: ['灵异', '无女主'],
                  abstract: '一栋屹立在永夜中的大楼。',
                  score: '9.6',
                  read_count: '0',
                  hot: 30630000,
                  creation_status: '0',
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const service = new FanqieService(
      async () => createConfig({ rankingApiTemplate: LEGACY_FANQIE_RANKING_URL }),
      { maxRetries: 0, retryBaseDelayMs: 0 },
    );

    const femaleComplete = await service.fetchRanking({
      channel: 'female',
      rankType: 'complete',
      limit: 5,
    });
    expect(femaleComplete.source).toBe('live-api');
    expect(requestedUrls[0]).toContain('side_type=11');
    expect(requestedUrls[0]).toContain('type=0');
    expect(femaleComplete.books[0].category).toBe('灵异');
    expect(femaleComplete.books[0].tags).toEqual(['灵异', '无女主']);
    expect(femaleComplete.books[0].readCountText).toBe('3063.0万热度');
    expect(femaleComplete.books[0].status).toBe('已完结');
    expect(femaleComplete.books[0].wordCountText).toBe('全本已完结');

    const maleNew = await service.fetchRanking({ channel: 'male', rankType: 'new', limit: 5 });
    expect(maleNew.apiEndpoint).toContain('side_type=15');
    expect(maleNew.apiEndpoint).toContain('type=1');

    const maleHot = await service.fetchRanking({ channel: 'male', rankType: 'hot', limit: 5 });
    expect(maleHot.apiEndpoint).toContain('side_type=17');
    expect(maleHot.apiEndpoint).toContain('type=1');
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

  it('fetches and caches public chapter directory metadata with volume, preview flags, and offline snapshot support', async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      expect(url).toContain('directory/detail?bookId=7617740782291651646');
      return new Response(
        JSON.stringify({
          code: 0,
          data: {
            volumeNameList: ['第一卷：永夜初临', '第二卷：诡楼深处'],
            chapterListWithVolume: [
              [
                {
                  itemId: 'item-001',
                  title: '第1章 这不是他的沙发',
                  volume_name: '第一卷：永夜初临',
                  realChapterOrder: '1',
                  firstPassTime: '1773728030',
                  needPay: 0,
                  isChapterLock: false,
                },
                {
                  itemId: 'item-002',
                  title: '第2章 游戏开始',
                  volume_name: '第一卷：永夜初临',
                  realChapterOrder: '2',
                  firstPassTime: '1773814430',
                  needPay: 0,
                  isChapterLock: true,
                },
              ],
              [
                {
                  itemId: 'item-003',
                  title: '第3章 写日记的人',
                  volume_name: '第二卷：诡楼深处',
                  realChapterOrder: '3',
                  firstPassTime: '1773900830',
                  needPay: 1,
                  isChapterLock: true,
                },
              ],
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const service = new FanqieService(async () => createConfig(), {
      maxRetries: 0,
      retryBaseDelayMs: 0,
    });

    // Live fetch
    const liveDir = await service.fetchBookDirectory('7617740782291651646');
    expect(liveDir.source).toBe('live-api');
    expect(liveDir.totalChapters).toBe(3);
    expect(liveDir.freePreviewCount).toBe(1);
    expect(liveDir.volumes).toEqual(['第一卷：永夜初临', '第二卷：诡楼深处']);
    expect(liveDir.bookUrl).toBe('https://fanqienovel.com/page/7617740782291651646');
    expect(liveDir.chapters[0].isFreeWebPreview).toBe(true);
    expect(liveDir.chapters[0].readerUrl).toBe('https://fanqienovel.com/reader/item-001');
    expect(liveDir.chapters[0].publishedAt).toBeTruthy();
    expect(liveDir.chapters[1].isFreeWebPreview).toBe(false);
    expect(liveDir.chapters[2].needPay).toBe(true);
    expect(liveDir.latestChapterTitle).toBe('第3章 写日记的人');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Cached hit avoids duplicate HTTP call
    const cachedDir = await service.fetchBookDirectory('7617740782291651646');
    expect(cachedDir.source).toBe('cached');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // forceRefresh triggers fresh fetch
    const refreshedDir = await service.fetchBookDirectory('7617740782291651646', true);
    expect(refreshedDir.source).toBe('live-api');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Offline snapshot book returns structured local sample directory without network call
    const snapDir = await service.fetchBookDirectory('fq-snap-1001');
    expect(snapDir.source).toBe('offline-snapshot');
    expect(snapDir.totalChapters).toBe(5);
    expect(snapDir.warning).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Empty ID rejects cleanly
    await expect(service.fetchBookDirectory('   ')).rejects.toThrow(/书籍 ID/);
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
