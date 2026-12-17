import type {
  FanqieBatchRequest,
  FanqieBatchResponse,
  FanqieBatchSourceReport,
  FanqieBook,
  FanqieChannel,
  FanqieFetchRequest,
} from '../../../shared/types';
import { FANQIE_CATEGORIES } from '../../../shared/constants';
import { CHANNEL_LABEL_MAP, MAX_BATCH_CONCURRENCY, RANK_LABEL_MAP } from './constants';
import { computeTrendStats, filterByKeyword } from './bookFilters';
import { fetchRanking } from './ranking';
import { normalizeChannel, normalizeRankType } from './parseUtils';
import type { FanqieRuntime } from './runtime';

export async function fetchAllPublicApis(rt: FanqieRuntime, req: FanqieBatchRequest): Promise<FanqieBatchResponse> {
  const startedAt = Date.now();
  const pagesPerSource = Math.min(3, Math.max(1, Math.round(req.pagesPerSource ?? 1)));
  const limitPerPage = Math.min(50, Math.max(5, Math.round(req.limitPerPage ?? 30)));
  const keyword = (req.keyword ?? '').trim();
  const forceRefresh = Boolean(req.forceRefresh);

  interface BatchTask {
    readonly id: string;
    readonly label: string;
    readonly apiType: 'ranking' | 'category';
    readonly fetchReq: FanqieFetchRequest;
  }

  const tasks: BatchTask[] = [];
  const seenTaskIds = new Set<string>();

  for (const rawChannel of req.channels) {
    const channel = normalizeChannel(rawChannel);
    for (const rawRank of req.rankTypes) {
      const rankType = normalizeRankType(rawRank);
      const taskId = `rank:${channel}:${rankType}`;
      if (seenTaskIds.has(taskId)) {
        continue;
      }
      seenTaskIds.add(taskId);
      tasks.push({
        id: taskId,
        label: `${CHANNEL_LABEL_MAP[channel]}·${RANK_LABEL_MAP[rankType]}`,
        apiType: 'ranking',
        fetchReq: {
          mode: 'ranking',
          channel,
          rankType,
          limit: limitPerPage,
          pages: pagesPerSource,
          offset: 0,
          forceRefresh,
        },
      });
    }
  }

  for (const rawCategoryId of req.categoryIds) {
    const categoryId = rawCategoryId.trim();
    if (categoryId.length === 0) {
      continue;
    }
    const taskId = `cat:${categoryId}`;
    if (seenTaskIds.has(taskId)) {
      continue;
    }
    seenTaskIds.add(taskId);
    const meta = FANQIE_CATEGORIES.find((item) => item.id === categoryId);
    const channel: FanqieChannel = meta?.channel ?? 'male';
    tasks.push({
      id: taskId,
      label: `${channel === 'female' ? '女频' : '男频'}分类·${meta?.name ?? categoryId}`,
      apiType: 'category',
      fetchReq: {
        mode: 'category',
        channel,
        rankType: 'read',
        categoryId,
        limit: limitPerPage,
        pages: pagesPerSource,
        offset: 0,
        forceRefresh,
      },
    });
  }

  if (tasks.length === 0) {
    throw new Error('请至少选择一个公开榜单或题材分类再执行批量聚合抓取');
  }

  const sourceReports: FanqieBatchSourceReport[] = new Array(tasks.length);
  const rawBooksByTask: FanqieBook[][] = new Array(tasks.length);
  let cursor = 0;

  const worker = async (): Promise<void> => {
    while (cursor < tasks.length) {
      const currentIndex = cursor;
      cursor += 1;
      const task = tasks[currentIndex];
      try {
        const response = await fetchRanking(rt, task.fetchReq);
        rawBooksByTask[currentIndex] = response.books;
        sourceReports[currentIndex] = {
          id: task.id,
          label: task.label,
          apiType: task.apiType,
          endpoint: response.apiEndpoint,
          status: response.source,
          count: response.books.length,
          ...(response.warning ? { error: response.warning } : {}),
        };
      } catch (err: unknown) {
        rawBooksByTask[currentIndex] = [];
        sourceReports[currentIndex] = {
          id: task.id,
          label: task.label,
          apiType: task.apiType,
          endpoint: '',
          status: 'failed',
          count: 0,
          error: err instanceof Error ? err.message : '抓取失败',
        };
      }
    }
  };

  const workerCount = Math.min(MAX_BATCH_CONCURRENCY, tasks.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  let rawTotalCount = 0;
  const mergedMap = new Map<string, FanqieBook>();

  for (let i = 0; i < tasks.length; i += 1) {
    const taskBooks = rawBooksByTask[i] ?? [];
    const taskLabel = tasks[i].label;
    rawTotalCount += taskBooks.length;

    for (const book of taskBooks) {
      const sourceTag = `${taskLabel} #${book.rankPosition}`;
      const existing = mergedMap.get(book.bookId);
      if (!existing) {
        mergedMap.set(book.bookId, {
          ...book,
          tags: [...book.tags],
          sourceLabel: taskLabel,
          matchedSources: [sourceTag],
        });
        continue;
      }

      const matched = existing.matchedSources ? [...existing.matchedSources] : [];
      if (!matched.includes(sourceTag)) {
        matched.push(sourceTag);
      }
      const mergedTags = Array.from(new Set([...existing.tags, ...book.tags])).slice(0, 8);
      const betterAuthor =
        existing.author === '番茄签约作者' && book.author !== '番茄签约作者'
          ? book.author
          : existing.author;
      const betterAbstract =
        book.abstract.length > existing.abstract.length ? book.abstract : existing.abstract;
      const betterWordCount =
        existing.wordCountText.includes('万字') || !book.wordCountText.includes('万字')
          ? existing.wordCountText
          : book.wordCountText;

      mergedMap.set(book.bookId, {
        ...existing,
        author: betterAuthor,
        abstract: betterAbstract,
        wordCountText: betterWordCount,
        score: Math.max(existing.score, book.score),
        rankPosition: Math.min(existing.rankPosition, book.rankPosition),
        tags: mergedTags,
        coverUrl: existing.coverUrl ?? book.coverUrl,
        hotValue: Math.max(existing.hotValue ?? 0, book.hotValue ?? 0) || undefined,
        matchedSources: matched,
      });
    }
  }

  const sortedUnique = Array.from(mergedMap.values())
    .sort((a, b) => {
      const hitDiff = (b.matchedSources?.length ?? 1) - (a.matchedSources?.length ?? 1);
      if (hitDiff !== 0) {
        return hitDiff;
      }
      if (a.rankPosition !== b.rankPosition) {
        return a.rankPosition - b.rankPosition;
      }
      return b.score - a.score;
    })
    .map((book, idx) => ({
      ...book,
      rankPosition: idx + 1,
    }));

  const finalBooks = keyword.length > 0 ? filterByKeyword(sortedUnique, keyword) : sortedUnique;
  const stats = computeTrendStats(finalBooks);
  const liveCount = sourceReports.filter(
    (r) => r.status === 'live-api' || r.status === 'cached',
  ).length;
  const failedOrFallback = sourceReports.length - liveCount;
  const warning =
    failedOrFallback > 0
      ? `本次共调度 ${sourceReports.length} 个公开接口：${liveCount} 个实时/缓存命中，${failedOrFallback} 个已自动降级或失败。`
      : undefined;

  return {
    books: finalBooks,
    rawTotalCount,
    uniqueCount: finalBooks.length,
    sourceReports,
    categoryStats: stats.categoryStats,
    tagStats: stats.tagStats,
    fetchedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    ...(warning ? { warning } : {}),
  };
}
