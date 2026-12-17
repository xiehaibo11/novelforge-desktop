import type { FanqieBookDirectoryResponse, FanqieChapterMeta } from '../../../shared/types';
import { DEFAULT_FANQIE_DIRECTORY_URL } from '../../../shared/constants';
import { DIRECTORY_CACHE_TTL_MS } from './constants';
import { CURATED_FANQIE_SNAPSHOT } from './snapshot';
import { isRecord, pickPositiveNumber, pickString } from './parseUtils';
import { decodeFanqiePuaText } from './puaDecode';
import { OFFLINE_SAMPLE_VOLUME_NAME } from '../../../shared/directoryDigest';
import {
  enforceRateLimit,
  fetchWithRetry,
  setDirectoryCacheEntry,
  type FanqieRuntime,
} from './runtime';

export function buildOfflineSnapshotDirectory(bookId: string): FanqieBookDirectoryResponse {
  const matched = CURATED_FANQIE_SNAPSHOT.find((b) => b.bookId === bookId);
  const cleanTitle = (matched?.title ?? '示例作品').replace(/^《|》$/g, '').trim();
  const volumeName = OFFLINE_SAMPLE_VOLUME_NAME;
  const sampleTitles = [
    `第1章 开局异变：${cleanTitle.slice(0, 12)}`,
    '第2章 金手指初显，反派集体破防',
    '第3章 首次降维打脸与核心钩子引爆',
    '第4章 迪化脑补升级，全员开始怀疑人生',
    '第5章 更大副本开启，前十章高潮收束',
  ];
  const chapters: FanqieChapterMeta[] = sampleTitles.map((title, idx) => ({
    itemId: `${bookId}-ch-${idx + 1}`,
    order: idx + 1,
    title,
    volumeName,
    isFreeWebPreview: true,
    needPay: false,
    readerUrl: '',
  }));
  return {
    bookId,
    bookUrl: 'https://fanqienovel.com/',
    volumes: [volumeName],
    chapters,
    totalChapters: chapters.length,
    freePreviewCount: chapters.length,
    latestChapterTitle: chapters[chapters.length - 1]?.title,
    source: 'offline-snapshot',
    fetchedAt: new Date().toISOString(),
    warning: '当前为内置离线参考样例书目，以下展示结构化示例章纲与内置开篇节选。',
  };
}

export function parseDirectoryPayload(
  bookId: string,
  payload: unknown,
): FanqieBookDirectoryResponse {
  const fetchedAt = new Date().toISOString();
  const bookUrl = `https://fanqienovel.com/page/${encodeURIComponent(bookId)}`;
  const data = isRecord(payload) && isRecord(payload.data) ? payload.data : payload;
  const volumeNames: string[] = [];
  if (isRecord(data) && Array.isArray(data.volumeNameList)) {
    for (const rawVol of data.volumeNameList) {
      if (typeof rawVol === 'string' && rawVol.trim().length > 0) {
        volumeNames.push(decodeFanqiePuaText(rawVol));
      }
    }
  }

  const chapters: FanqieChapterMeta[] = [];
  const seenVolumes = new Set<string>(volumeNames);

  const pushRawChapter = (rawCh: unknown, fallbackVolume: string): void => {
    if (!isRecord(rawCh)) {
      return;
    }
    const itemId = pickString(rawCh, ['itemId', 'item_id', 'chapter_id', 'id']);
    const rawTitle = pickString(rawCh, ['title', 'chapter_title', 'name']);
    const title = decodeFanqiePuaText(rawTitle);
    if (!itemId || title.length === 0) {
      return;
    }
    const volRaw = decodeFanqiePuaText(
      pickString(rawCh, ['volume_name', 'volumeName']),
    );
    const volumeName = volRaw || fallbackVolume || '第一卷：默认';
    if (!seenVolumes.has(volumeName)) {
      seenVolumes.add(volumeName);
      volumeNames.push(volumeName);
    }

    const parsedOrder = pickPositiveNumber(rawCh, [
      'realChapterOrder',
      'chapter_order',
      'order',
    ]);
    const order = parsedOrder !== null ? Math.floor(parsedOrder) : chapters.length + 1;

    const passTimeNum = pickPositiveNumber(rawCh, [
      'firstPassTime',
      'first_pass_time',
      'updateTime',
    ]);
    let publishedAt: string | undefined;
    if (passTimeNum !== null && passTimeNum > 1_000_000_000) {
      const ms = passTimeNum > 1_000_000_000_000 ? passTimeNum : passTimeNum * 1000;
      const dt = new Date(ms);
      if (!Number.isNaN(dt.getTime())) {
        publishedAt = dt.toISOString();
      }
    }

    const needPay =
      rawCh.needPay === 1 ||
      rawCh.needPay === true ||
      rawCh.isPaidPublication === true ||
      rawCh.isPaidStory === true;
    const isLocked =
      rawCh.isChapterLock === true || rawCh.isChapterLock === 1;
    const isFreeWebPreview = !isLocked && !needPay;

    chapters.push({
      itemId,
      order,
      title,
      volumeName,
      ...(publishedAt ? { publishedAt } : {}),
      isFreeWebPreview,
      needPay,
      readerUrl: `https://fanqienovel.com/reader/${encodeURIComponent(itemId)}`,
    });
  };

  if (isRecord(data) && Array.isArray(data.chapterListWithVolume)) {
    data.chapterListWithVolume.forEach((volGroup, volIndex) => {
      const fallbackVol = volumeNames[volIndex] ?? `第${volIndex + 1}卷`;
      if (Array.isArray(volGroup)) {
        for (const ch of volGroup) {
          pushRawChapter(ch, fallbackVol);
        }
      }
    });
  } else if (isRecord(data)) {
    const flatList = data.chapterList ?? data.item_data_list ?? data.chapters;
    if (Array.isArray(flatList)) {
      for (const ch of flatList) {
        pushRawChapter(ch, volumeNames[0] ?? '第一卷：默认');
      }
    }
  }

  const freePreviewCount = chapters.filter((ch) => ch.isFreeWebPreview).length;
  const latest = chapters[chapters.length - 1];

  return {
    bookId,
    bookUrl,
    volumes: volumeNames.length > 0 ? volumeNames : ['第一卷：默认'],
    chapters,
    totalChapters: chapters.length,
    freePreviewCount,
    ...(latest ? { latestChapterTitle: latest.title } : {}),
    ...(latest?.publishedAt ? { latestUpdatedAt: latest.publishedAt } : {}),
    source: 'live-api',
    fetchedAt,
    ...(chapters.length === 0
      ? { warning: '番茄公开目录接口暂未返回章节条目，可直接点击前往番茄官网查看。' }
      : {}),
  };
}

export async function fetchBookDirectory(
  rt: FanqieRuntime,
  rawBookId: string,
  forceRefresh = false,
): Promise<FanqieBookDirectoryResponse> {
  const bookId = rawBookId.trim();
  if (bookId.length === 0) {
    throw new Error('缺少有效的书籍 ID');
  }

  if (
    bookId.startsWith('fq-snap-') ||
    CURATED_FANQIE_SNAPSHOT.some((item) => item.bookId === bookId)
  ) {
    return buildOfflineSnapshotDirectory(bookId);
  }

  if (!forceRefresh) {
    const cached = rt.directoryCache.get(bookId);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        ...cached.response,
        source: 'cached',
      };
    }
  }

  const config = await rt.getConfig();
  const endpoint = DEFAULT_FANQIE_DIRECTORY_URL.replace(
    /\{bookId\}/g,
    encodeURIComponent(bookId),
  );
  await enforceRateLimit(rt, config.minIntervalMs);
  const payload = await fetchWithRetry(
    rt,
    endpoint,
    config.timeoutMs,
    rt.directoryFetcher,
  );
  const parsed = parseDirectoryPayload(bookId, payload);

  if (parsed.chapters.length > 0) {
    setDirectoryCacheEntry(rt, bookId, {
      response: parsed,
      expiresAt: Date.now() + DIRECTORY_CACHE_TTL_MS,
    });
  }

  return parsed;
}
