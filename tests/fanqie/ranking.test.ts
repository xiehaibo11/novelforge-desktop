import { afterEach, describe, expect, it, vi } from 'vitest';
import { FanqieService } from '../../src/main/services/fanqieService';
import { createConfig } from './fixtures';

describe('FanqieService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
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
});
