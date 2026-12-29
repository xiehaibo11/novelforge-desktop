import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TitleCheckService,
  computeTitleSimilarity,
  isEffectiveExactTitleMatch,
  normalizeBookTitle,
} from '../src/main/services/titleCheckService';

describe('TitleCheckService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('normalizes punctuation/brackets and computes accurate similarity & exact collision rules', () => {
    expect(normalizeBookTitle('《大学没毕业，你怎么登上福布斯了！》')).toBe(
      '大学没毕业你怎么登上福布斯了',
    );
    expect(
      isEffectiveExactTitleMatch(
        normalizeBookTitle('大学没毕业，你怎么登上福布斯了'),
        normalizeBookTitle('大学没毕业你怎么登上福布斯'),
      ),
    ).toBe(true);
    expect(
      computeTitleSimilarity(
        '《大学没毕业，你怎么登上福布斯了》',
        '《二本没毕业，你怎么登上福布斯了》',
      ),
    ).toBeGreaterThanOrEqual(75);
    expect(
      computeTitleSimilarity(
        '《双界掘金：从矿脉到万亿财阀》',
        '《十日终焉》',
      ),
    ).toBeLessThan(30);
  });

  it('detects exact matches across Fanqie, Baike, Web Index, and Local library while rejecting synthetic Baidu query false positives', async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);

      // 1. Existing novel: 诡秘之主 (Baike + Baidu entity sugrec hit)
      if (url.includes(encodeURIComponent('诡秘之主'))) {
        if (url.includes('BaikeLemmaCardApi')) {
          return new Response(
            JSON.stringify({ title: '诡秘之主', desc: '爱潜水的乌贼创作的长篇小说' }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.includes('sugrec')) {
          return new Response(
            JSON.stringify({ q: '诡秘之主', g: [{ q: '诡秘之主百度百科' }, { q: '诡秘之主动漫' }] }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(JSON.stringify({ code: 0, data: { ret_data: [], datas: { list: [] } } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      // 2. Similar novel on Zongheng only
      if (url.includes(encodeURIComponent('大三没毕业，你怎么登上福布斯了'))) {
        if (url.includes('zongheng')) {
          return new Response(
            JSON.stringify({
              code: 0,
              data: {
                datas: {
                  list: [
                    {
                      name: '<font color="RED">二本没毕业</font>，你怎么登上福布斯了',
                      authorName: '测试作者',
                      cateName: '都市',
                    },
                  ],
                },
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(JSON.stringify({ code: 0, data: { ret_data: [] }, g: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      // 3. Brand new unique title (Baidu echoes synthetic "<title>小说" — must NOT false-positive!)
      if (url.includes('sugrec')) {
        return new Response(
          JSON.stringify({
            q: '星野矿脉：双界财阀崛起记',
            g: [
              { q: '星野矿脉双界财阀崛起记小说' },
              { q: '星野矿脉双界财阀崛起记免费阅读' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      return new Response(JSON.stringify({ code: 0, data: { ret_data: [], datas: { list: [] } } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const service = new TitleCheckService({
      timeoutMs: 3000,
      getLocalTitles: async () => [
        { title: '《这个游戏不对劲，我挖矿成神！》', category: '穿越', label: '拆书参考库' },
      ],
    });

    // Exact web duplicate (Baike + entity index)
    const dupRes = await service.checkTitleUniqueness('《诡秘之主》');
    expect(dupRes.status).toBe('duplicate');
    expect(dupRes.exactMatches.some((m) => m.source === 'baike')).toBe(true);
    expect(dupRes.exactMatches.some((m) => m.source === 'web-index')).toBe(true);

    // High-similarity warning on Zongheng
    const simRes = await service.checkTitleUniqueness('《大三没毕业，你怎么登上福布斯了》');
    expect(simRes.status).toBe('similar');
    expect(simRes.similarMatches[0].source).toBe('zongheng');
    expect(simRes.similarMatches[0].matchedTitle).toBe('二本没毕业，你怎么登上福布斯了');

    // Genuine unique title with synthetic Baidu echo -> MUST pass as unique!
    const uniqueRes = await service.checkTitleUniqueness('《星野矿脉：双界财阀崛起记》');
    expect(uniqueRes.status).toBe('unique');
    expect(uniqueRes.exactMatches).toHaveLength(0);

    // Local deconstructed library duplicate -> blocked!
    const localDup = await service.checkTitleUniqueness('《这个游戏不对劲，我挖矿成神！》');
    expect(localDup.status).toBe('duplicate');
    expect(localDup.exactMatches.some((m) => m.source === 'local')).toBe(true);
  });

  it('catches source-book proprietary title-word leakage (e.g., 惊鸿 / 长生万古) instead of false-positive unique', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ code: 0, data: { ret_data: [], datas: { list: [] } }, g: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    const service = new TitleCheckService({
      timeoutMs: 2000,
      getLocalTitles: async () => [
        { title: '《惊鸿》', category: '玄幻', label: '拆书参考库' },
        { title: '《长生万古》', category: '仙侠', label: '拆书参考库' },
      ],
    });

    const leaked = await service.checkTitleUniqueness('《永夜禁区：我在惊鸿里反向收割法则》');
    expect(leaked.status).toBe('similar');
    expect(leaked.similarMatches.some((m) => m.source === 'local' && m.matchedTitle.includes('惊鸿'))).toBe(true);

    const leakedLong = await service.checkTitleUniqueness('《星野之境：惊鸿与长生万古的热血燃向变奏》');
    expect(leakedLong.status).toBe('similar');
    expect(leakedLong.similarMatches.length).toBeGreaterThanOrEqual(2);

    const cleanOriginal = await service.checkTitleUniqueness('《废丹房杂役开局：我靠悟性面板重塑剑坛》');
    expect(cleanOriginal.status).toBe('unique');
  });

  it('其他站可用但番茄失败时不能判为唯一，重查要能发现同名', async () => {
    let attempts = 0;
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.includes('fanqiesdk')) {
        attempts++;
        return Response.json(attempts === 1 ? { code: 1 } :
          { code: 0, data: { ret_data: [{ book_info: { title: '山河书' } }] } });
      }
      return Response.json({ data: { datas: { list: [] } }, g: [] });
    });
    const service = new TitleCheckService();
    expect((await service.checkTitleUniqueness('山河书')).status).toBe('offline-unchecked');
    expect((await service.checkTitleUniqueness('山河书')).status).toBe('duplicate');
    expect(attempts).toBe(2);
  });

  it('degrades transparently to offline-unchecked when all remote sources fail', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('Network unreachable');
      }),
    );

    const service = new TitleCheckService({ timeoutMs: 1000 });
    const reports = await service.checkTitlesBatch(['《长夜潮汐：无尽矿界》']);
    expect(reports).toHaveLength(1);
    expect(reports[0].status).toBe('offline-unchecked');
    expect(reports[0].summary).toContain('离线');
  });
});
