import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEGACY_FANQIE_RANKING_URL } from '@shared/constants';
import { FanqieService } from '../../src/main/services/fanqieService';
import { createConfig } from './fixtures';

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
});
