import { afterEach, describe, expect, it, vi } from 'vitest';
import { FanqieService } from '../../src/main/services/fanqieService';
import { createConfig } from './fixtures';

describe('FanqieService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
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
});
