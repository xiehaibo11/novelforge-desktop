import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactElement } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Clock,
  Cpu,
  Database,
  Download,
  FileUp,
  Flame,
  GitMerge,
  Layers,
  ListOrdered,
  Loader2,
  Radar,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Star,
  Tag,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  FANQIE_CATEGORIES,
  FANQIE_CHANNEL_META,
  FANQIE_RANK_META,
} from '@shared/constants';
import type { DesktopApi } from '@shared/ipc';
import type {
  CreateProjectRequest,
  DeconstructedBook,
  FanqieApiMode,
  FanqieBatchResponse,
  FanqieBook,
  FanqieChannel,
  FanqieFetchResponse,
  FanqieRankType,
  FanqieTrendStat,
} from '@shared/types';
import { FanqieBookDrawer } from './FanqieBookDrawer';
import { FusionCompanionModal } from './FusionCompanionModal';

export interface FanqieRadarViewProps {
  api: DesktopApi;
  deconstructedBooks: DeconstructedBook[];
  hasLlmConfigured: boolean;
  cachedResponse: FanqieFetchResponse | null;
  cachedBatchResponse: FanqieBatchResponse | null;
  onResponseChange: (response: FanqieFetchResponse) => void;
  onBatchResponseChange: (response: FanqieBatchResponse) => void;
  onBookDeconstructed: (book: DeconstructedBook) => void;
  onCreateProjectFromTrend: (req: CreateProjectRequest) => Promise<void>;
  onJumpToFusion: () => void;
  onJumpToFusionWithBooks: (deconstructedIds: string[]) => void;
  onNotify: (
    message: string,
    level?: 'success' | 'info' | 'error',
    action?: { label: string; onClick: () => void }
  ) => void;
}

type RadarMode = FanqieApiMode | 'batch';

const SEARCH_QUICK_KEYWORDS: readonly string[] = [
  '穿书',
  '规则怪谈',
  '系统',
  '迪化',
  '程序员',
  '末世',
  '高武',
  '年代',
  '快穿',
  '玄幻脑洞',
];

const HOT_PRESET_CATEGORY_IDS: readonly string[] = [
  '257', // 玄幻脑洞
  '262', // 都市脑洞
  '1014', // 都市高武
  '539', // 悬疑脑洞
  '751', // 悬疑灵异
  '272', // 历史脑洞
  '8', // 科幻末世
  '267', // 现言脑洞
  '253', // 古言脑洞
  '246', // 宫斗宅斗
];

function formatFetchTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return parsed.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getRankMedalClass(rank: number): string {
  if (rank === 1) {
    return 'bg-amber-500/20 text-amber-300 border-amber-400/50 shadow-sm shadow-amber-500/20';
  }
  if (rank === 2) {
    return 'bg-slate-300/15 text-slate-200 border-slate-300/40';
  }
  if (rank === 3) {
    return 'bg-orange-500/20 text-orange-300 border-orange-400/40';
  }
  return 'bg-panel text-slate-400 border-border';
}

function formatBookLabel(title: string): string {
  const clean = title.replace(/^《|》$/g, '').trim();
  return `《${clean || title}》`;
}

function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

function formatBooksCsv(books: readonly FanqieBook[]): string {
  const header = [
    '排名',
    'bookId',
    '书名',
    '作者',
    '主分类',
    '标签',
    '评分',
    '在读/热度',
    '字数',
    '连载状态',
    '频道',
    '来源命中榜单',
    '简介',
  ];
  const rows = books.map((b) =>
    [
      String(b.rankPosition),
      b.bookId,
      b.title,
      b.author,
      b.category,
      b.tags.join('|'),
      b.score.toFixed(1),
      b.readCountText,
      b.wordCountText,
      b.status,
      b.channel,
      (b.matchedSources ?? (b.sourceLabel ? [b.sourceLabel] : [])).join(' ; '),
      b.abstract,
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return `\uFEFF${[header.join(','), ...rows].join('\n')}`;
}

function computeLocalTrendStats(books: readonly FanqieBook[]): {
  categoryStats: FanqieTrendStat[];
  tagStats: FanqieTrendStat[];
} {
  const catMap = new Map<string, number>();
  const tagMap = new Map<string, number>();
  for (const book of books) {
    const cat = book.category.trim();
    if (cat.length > 0) {
      catMap.set(cat, (catMap.get(cat) ?? 0) + 1);
    }
    for (const rawTag of book.tags) {
      const tag = rawTag.trim();
      if (tag.length > 0) {
        tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
      }
    }
  }
  const sortTop = (map: Map<string, number>, max: number): FanqieTrendStat[] =>
    Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'))
      .slice(0, max);
  return {
    categoryStats: sortTop(catMap, 12),
    tagStats: sortTop(tagMap, 16),
  };
}

interface MarketInsightSummary {
  avgScore: number;
  highScoreCount: number;
  ongoingPct: number;
  topPatterns: Array<{ label: string; count: number; sampleTitle: string }>;
}

const TITLE_FORMULA_DETECTORS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: '开局/觉醒流', regex: /开局|觉醒|绑定/ },
  { label: '穿书/穿越/重生', regex: /穿书|穿成|穿越|重生|快穿/ },
  { label: '系统/面板流', regex: /系统|面板|加点|词条/ },
  { label: '反差句式（让你/谁懂/我靠）', regex: /让你|我靠|我在|什么|反手/ },
  { label: '年代/七零八零', regex: /年代|七零|八零|九零|59|60/ },
  { label: '诡异/游戏/末世', regex: /诡异|恐怖|怪谈|游戏|末世|废土/ },
  { label: '反派/大佬/魔尊', regex: /反派|大佬|魔尊|霸总|暴君/ },
];

function buildMarketInsights(books: readonly FanqieBook[]): MarketInsightSummary | null {
  if (books.length === 0) return null;
  const totalScore = books.reduce((sum, b) => sum + b.score, 0);
  const highScoreCount = books.filter((b) => b.score >= 9.3).length;
  const ongoingCount = books.filter((b) => b.status === '连载中').length;
  const topPatterns = TITLE_FORMULA_DETECTORS.map((d) => {
    const matched = books.filter((b) => d.regex.test(b.title));
    return {
      label: d.label,
      count: matched.length,
      sampleTitle: matched[0]?.title ?? '',
    };
  })
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    avgScore: Number((totalScore / books.length).toFixed(2)),
    highScoreCount,
    ongoingPct: Math.round((ongoingCount / books.length) * 100),
    topPatterns,
  };
}

function formatBooksMarkdown(
  books: readonly FanqieBook[],
  categoryStats: readonly FanqieTrendStat[],
  tagStats: readonly FanqieTrendStat[],
  summaryTitle: string,
): string {
  const catLine =
    categoryStats.length > 0
      ? categoryStats.map((s) => `${s.name} (${s.count})`).join(' · ')
      : '无';
  const tagLine =
    tagStats.length > 0 ? tagStats.map((s) => `#${s.name}(${s.count})`).join(' ') : '无';
  const lines = books.map((b) => {
    const sources = b.matchedSources?.length ? b.matchedSources.join(' / ') : b.sourceLabel ?? b.source;
    return [
      `### #${b.rankPosition} ${formatBookLabel(b.title)}`,
      `- **作者**：${b.author} ｜ **分类**：${b.category} ｜ **评分**：${b.score.toFixed(1)} ｜ **热度**：${b.readCountText} ｜ **状态**：${b.status}`,
      `- **标签**：${b.tags.join('、')}`,
      `- **命中公开接口**：${sources}`,
      `- **简介**：${b.abstract}`,
    ].join('\n');
  });

  return [
    `# ${summaryTitle}`,
    '',
    `- **导出时间**：${new Date().toLocaleString('zh-CN')}`,
    `- **收录书目总数**：${books.length} 本（仅公开榜单与书目元数据）`,
    `- **热门题材分布**：${catLine}`,
    `- **高频标签趋势**：${tagLine}`,
    '',
    ...lines,
    '',
  ].join('\n');
}

export function FanqieRadarView({
  api,
  deconstructedBooks,
  hasLlmConfigured,
  cachedResponse,
  cachedBatchResponse,
  onResponseChange,
  onBatchResponseChange,
  onBookDeconstructed,
  onCreateProjectFromTrend,
  onJumpToFusion,
  onJumpToFusionWithBooks,
  onNotify,
}: FanqieRadarViewProps): ReactElement {
  const isMountedRef = useRef<boolean>(true);
  const requestSeqRef = useRef<number>(0);

  const [radarMode, setRadarMode] = useState<RadarMode>(() =>
    cachedBatchResponse && !cachedResponse ? 'batch' : cachedResponse?.mode ?? 'ranking',
  );
  const [channel, setChannel] = useState<FanqieChannel>(
    () => cachedResponse?.books[0]?.channel ?? 'male',
  );
  const [rankType, setRankType] = useState<FanqieRankType>(
    () => cachedResponse?.books[0]?.rankType ?? 'read',
  );
  const [categoryGender, setCategoryGender] = useState<'male' | 'female'>('male');
  const [categoryId, setCategoryId] = useState<string>('257');
  const [pages, setPages] = useState<number>(1);
  const [keyword, setKeyword] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('穿书');
  const [trendFilter, setTrendFilter] = useState<string>('');
  const [useLlmDeconstruct, setUseLlmDeconstruct] = useState<boolean>(false);

  // Batch aggregation configurator state
  const [batchChannels, setBatchChannels] = useState<FanqieChannel[]>(['male', 'female']);
  const [batchRankTypes, setBatchRankTypes] = useState<FanqieRankType[]>([
    'read',
    'new',
    'hot',
    'complete',
  ]);
  const [batchCategoryIds, setBatchCategoryIds] = useState<string[]>([
    '257',
    '262',
    '539',
    '267',
  ]);
  const [batchPagesPerSource, setBatchPagesPerSource] = useState<number>(1);
  const [showBatchDiagnostics, setShowBatchDiagnostics] = useState<boolean>(true);

  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [batchLoading, setBatchLoading] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [deconstructingIds, setDeconstructingIds] = useState<string[]>([]);
  const [batchDeconstructing, setBatchDeconstructing] = useState<boolean>(false);
  const [importingTxt, setImportingTxt] = useState<boolean>(false);
  const [exportingFormat, setExportingFormat] = useState<'json' | 'csv' | 'md' | null>(null);
  const [showInsights, setShowInsights] = useState<boolean>(true);
  const [creatingFromTrend, setCreatingFromTrend] = useState<boolean>(false);
  const [activeDirectoryBook, setActiveDirectoryBook] = useState<FanqieBook | null>(null);
  const [companionSeedBook, setCompanionSeedBook] = useState<FanqieBook | null>(null);

  const fetchSingleMode = useCallback(
    async (opts: {
      mode: FanqieApiMode;
      channel: FanqieChannel;
      rankType: FanqieRankType;
      categoryId: string;
      keyword: string;
      pages: number;
      offset: number;
      forceRefresh: boolean;
      append?: boolean;
    }): Promise<void> => {
      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;
      if (opts.append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setFetchError(null);

      try {
        const res = await api.fetchFanqieRanking({
          mode: opts.mode,
          channel: opts.channel,
          rankType: opts.rankType,
          categoryId: opts.mode === 'category' ? opts.categoryId : undefined,
          limit: 30,
          offset: opts.offset,
          pages: opts.append ? 1 : opts.pages,
          // 仅搜书模式向远端透传关键词；榜单与分类拉取全量由前端实时过滤，避免清空搜索后数据缺失
          keyword: opts.mode === 'search' ? opts.keyword.trim() || undefined : undefined,
          forceRefresh: opts.forceRefresh,
        });
        if (!isMountedRef.current || requestSeqRef.current !== seq) {
          return;
        }
        if (res.ok) {
          if (opts.append && cachedResponse) {
            const seen = new Set(cachedResponse.books.map((b) => b.bookId));
            const appended = [...cachedResponse.books];
            let added = 0;
            for (const book of res.data.books) {
              if (!seen.has(book.bookId)) {
                seen.add(book.bookId);
                appended.push({ ...book, rankPosition: appended.length + 1 });
                added += 1;
              }
            }
            const recomputedStats = computeLocalTrendStats(appended);
            onResponseChange({
              ...res.data,
              books: appended,
              categoryStats: recomputedStats.categoryStats,
              tagStats: recomputedStats.tagStats,
            });
            onNotify(
              added > 0 ? `已追加加载 ${added} 本新书（当前共 ${appended.length} 本）` : '当前已是最后一页，无更多新书',
              'info',
            );
          } else {
            onResponseChange(res.data);
            if (opts.forceRefresh) {
              onNotify(`抓取完成，共获取 ${res.data.books.length} 本公开书目`, 'success');
            }
          }
        } else {
          setFetchError(res.error.message);
          onNotify(`抓取失败：${res.error.message}`, 'error');
        }
      } catch (err: unknown) {
        if (!isMountedRef.current || requestSeqRef.current !== seq) {
          return;
        }
        const message = err instanceof Error ? err.message : '请求番茄公开接口异常';
        setFetchError(message);
        onNotify(message, 'error');
      } finally {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [api, cachedResponse, onNotify, onResponseChange],
  );

  useEffect(() => {
    isMountedRef.current = true;
    if (!cachedResponse && !cachedBatchResponse) {
      void fetchSingleMode({
        mode: 'ranking',
        channel: 'male',
        rankType: 'read',
        categoryId: '257',
        keyword: '',
        pages: 1,
        offset: 0,
        forceRefresh: false,
      });
    }
    return () => {
      isMountedRef.current = false;
    };
    // Initial auto-fetch only when no cached response exists
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleModeSwitch(nextMode: RadarMode): void {
    setRadarMode(nextMode);
    setTrendFilter('');
    setFetchError(null);
    if (nextMode === 'ranking') {
      void fetchSingleMode({
        mode: 'ranking',
        channel,
        rankType,
        categoryId,
        keyword,
        pages,
        offset: 0,
        forceRefresh: false,
      });
    } else if (nextMode === 'category') {
      const catMeta = FANQIE_CATEGORIES.find((c) => c.id === categoryId);
      const targetChannel: FanqieChannel = catMeta?.channel ?? categoryGender;
      void fetchSingleMode({
        mode: 'category',
        channel: targetChannel,
        rankType: 'read',
        categoryId,
        keyword,
        pages,
        offset: 0,
        forceRefresh: false,
      });
    } else if (nextMode === 'search') {
      void fetchSingleMode({
        mode: 'search',
        channel: 'male',
        rankType: 'read',
        categoryId,
        keyword: searchQuery.trim() || '穿书',
        pages: 1,
        offset: 0,
        forceRefresh: false,
      });
    }
  }

  function handleChannelChange(next: FanqieChannel): void {
    setChannel(next);
    setTrendFilter('');
    void fetchSingleMode({
      mode: 'ranking',
      channel: next,
      rankType,
      categoryId,
      keyword,
      pages,
      offset: 0,
      forceRefresh: false,
    });
  }

  function handleRankTypeChange(next: FanqieRankType): void {
    setRankType(next);
    setTrendFilter('');
    void fetchSingleMode({
      mode: 'ranking',
      channel,
      rankType: next,
      categoryId,
      keyword,
      pages,
      offset: 0,
      forceRefresh: false,
    });
  }

  function handleSelectCategory(catId: string, catChannel: 'male' | 'female'): void {
    setCategoryId(catId);
    setCategoryGender(catChannel);
    setTrendFilter('');
    void fetchSingleMode({
      mode: 'category',
      channel: catChannel,
      rankType: 'read',
      categoryId: catId,
      keyword,
      pages,
      offset: 0,
      forceRefresh: false,
    });
  }

  function handleSearchSubmit(targetQuery?: string): void {
    const q = (targetQuery ?? searchQuery).trim();
    if (!q) {
      onNotify('请输入搜索关键词', 'error');
      return;
    }
    if (targetQuery !== undefined) {
      setSearchQuery(targetQuery);
    }
    setTrendFilter('');
    void fetchSingleMode({
      mode: 'search',
      channel: 'male',
      rankType: 'read',
      categoryId,
      keyword: q,
      pages,
      offset: 0,
      forceRefresh: true,
    });
  }

  function handleSingleRefresh(): void {
    if (radarMode === 'search') {
      handleSearchSubmit();
      return;
    }
    if (radarMode === 'category') {
      const catMeta = FANQIE_CATEGORIES.find((c) => c.id === categoryId);
      void fetchSingleMode({
        mode: 'category',
        channel: catMeta?.channel ?? categoryGender,
        rankType: 'read',
        categoryId,
        keyword,
        pages,
        offset: 0,
        forceRefresh: true,
      });
      return;
    }
    void fetchSingleMode({
      mode: 'ranking',
      channel,
      rankType,
      categoryId,
      keyword,
      pages,
      offset: 0,
      forceRefresh: true,
    });
  }

  function handleLoadNextPage(): void {
    if (!cachedResponse || radarMode === 'batch') {
      return;
    }
    const nextOffset = cachedResponse.nextOffset ?? cachedResponse.books.length;
    const catMeta = FANQIE_CATEGORIES.find((c) => c.id === categoryId);
    void fetchSingleMode({
      mode: radarMode,
      channel: radarMode === 'category' ? catMeta?.channel ?? categoryGender : channel,
      rankType,
      categoryId,
      keyword: radarMode === 'search' ? searchQuery : keyword,
      pages: 1,
      offset: nextOffset,
      forceRefresh: true,
      append: true,
    });
  }

  function toggleBatchChannel(target: FanqieChannel): void {
    setBatchChannels((prev) =>
      prev.includes(target) ? prev.filter((item) => item !== target) : [...prev, target],
    );
  }

  function toggleBatchRank(target: FanqieRankType): void {
    setBatchRankTypes((prev) =>
      prev.includes(target) ? prev.filter((item) => item !== target) : [...prev, target],
    );
  }

  function toggleBatchCategory(targetId: string): void {
    setBatchCategoryIds((prev) =>
      prev.includes(targetId) ? prev.filter((item) => item !== targetId) : [...prev, targetId],
    );
  }

  function applyBatchPreset(preset: 'male-all' | 'female-all' | 'core-all' | 'hot-mega' | 'clear'): void {
    if (preset === 'clear') {
      setBatchChannels([]);
      setBatchRankTypes([]);
      setBatchCategoryIds([]);
      return;
    }
    if (preset === 'male-all') {
      setBatchChannels(['male']);
      setBatchRankTypes(['read', 'new', 'hot', 'complete', 'rising', 'curated']);
      setBatchCategoryIds(['257', '262', '1014', '539', '272', '8']);
      return;
    }
    if (preset === 'female-all') {
      setBatchChannels(['female']);
      setBatchRankTypes(['read', 'new', 'hot', 'complete', 'rising', 'curated']);
      setBatchCategoryIds(['267', '253', '246', '748', '24', '79']);
      return;
    }
    if (preset === 'core-all') {
      setBatchChannels(['male', 'female', 'featured']);
      setBatchRankTypes(['read', 'new', 'hot', 'complete']);
      setBatchCategoryIds([]);
      return;
    }
    setBatchChannels(['male', 'female', 'featured']);
    setBatchRankTypes(['read', 'new', 'hot', 'complete', 'rising', 'curated']);
    setBatchCategoryIds([...HOT_PRESET_CATEGORY_IDS]);
  }

  const plannedBatchApiCount =
    batchChannels.length * batchRankTypes.length + batchCategoryIds.length;

  async function handleRunBatchFetch(forceRefresh: boolean): Promise<void> {
    if (plannedBatchApiCount === 0) {
      onNotify('请至少勾选 1 个榜单组合或题材分类', 'error');
      return;
    }
    setBatchLoading(true);
    setFetchError(null);
    setTrendFilter('');
    try {
      const res = await api.batchFetchFanqie({
        channels: batchChannels,
        rankTypes: batchRankTypes,
        categoryIds: batchCategoryIds,
        pagesPerSource: batchPagesPerSource,
        limitPerPage: 30,
        forceRefresh,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        onBatchResponseChange(res.data);
        onNotify(
          `全公开 API 聚合完成：调度 ${res.data.sourceReports.length} 个接口，去重收录 ${res.data.uniqueCount} 本（原始 ${res.data.rawTotalCount} 条）`,
          'success',
        );
      } else {
        setFetchError(res.error.message);
        onNotify(`批量聚合失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '批量聚合请求异常';
      setFetchError(message);
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setBatchLoading(false);
      }
    }
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (radarMode === 'search') {
        handleSearchSubmit();
      } else if (radarMode === 'batch') {
        void handleRunBatchFetch(false);
      } else {
        handleSingleRefresh();
      }
    }
  }

  async function handleDeconstructBook(book: FanqieBook): Promise<void> {
    if (deconstructingIds.includes(book.bookId)) {
      return;
    }
    setDeconstructingIds((prev) => [...prev, book.bookId]);
    try {
      const res = await api.deconstructBook({
        book: {
          bookId: book.bookId,
          title: book.title,
          author: book.author,
          category: book.category,
          tags: book.tags,
          abstract: book.abstract,
          sampleText: book.sampleText,
        },
        useLlm: useLlmDeconstruct,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        onBookDeconstructed(res.data);
        onNotify(`已拆书入库：${formatBookLabel(res.data.title)}`, 'success', {
          label: '去融书台 →',
          onClick: onJumpToFusion,
        });
      } else {
        onNotify(`拆书失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '拆书分析异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setDeconstructingIds((prev) => prev.filter((id) => id !== book.bookId));
      }
    }
  }

  const deconstructedIdSet = useMemo(
    () => new Set(deconstructedBooks.map((item) => item.bookId)),
    [deconstructedBooks],
  );

  const rawBooks: FanqieBook[] =
    radarMode === 'batch' ? cachedBatchResponse?.books ?? [] : cachedResponse?.books ?? [];
  const activeCategoryStats: FanqieTrendStat[] =
    radarMode === 'batch'
      ? cachedBatchResponse?.categoryStats ?? []
      : cachedResponse?.categoryStats ?? [];
  const activeTagStats: FanqieTrendStat[] =
    radarMode === 'batch'
      ? cachedBatchResponse?.tagStats ?? []
      : cachedResponse?.tagStats ?? [];

  const visibleBooks = useMemo(() => {
    const kw = radarMode === 'search' ? '' : keyword.trim().toLowerCase();
    const tf = trendFilter.trim().toLowerCase();
    return rawBooks.filter((book) => {
      if (tf.length > 0) {
        const hitTrend =
          book.category.toLowerCase().includes(tf) ||
          book.tags.some((t) => t.toLowerCase().includes(tf));
        if (!hitTrend) {
          return false;
        }
      }
      if (kw.length > 0) {
        const hay = `${book.title} ${book.author} ${book.category} ${book.tags.join(' ')} ${book.abstract}`.toLowerCase();
        return kw.split(/\s+/).every((tok) => hay.includes(tok));
      }
      return true;
    });
  }, [keyword, radarMode, rawBooks, trendFilter]);

  async function handleBatchDeconstructTop5(): Promise<void> {
    const candidates = visibleBooks
      .filter((b) => !deconstructedIdSet.has(b.bookId) && !deconstructingIds.includes(b.bookId))
      .slice(0, 5);
    if (candidates.length === 0) {
      onNotify('当前列表前 5 本热门书均已在拆书库中', 'info');
      return;
    }
    setBatchDeconstructing(true);
    let successCount = 0;
    try {
      for (const book of candidates) {
        if (!isMountedRef.current) {
          return;
        }
        const res = await api.deconstructBook({
          book: {
            bookId: book.bookId,
            title: book.title,
            author: book.author,
            category: book.category,
            tags: book.tags,
            abstract: book.abstract,
            sampleText: book.sampleText,
          },
          useLlm: useLlmDeconstruct,
        });
        if (res.ok && isMountedRef.current) {
          onBookDeconstructed(res.data);
          successCount += 1;
        }
      }
      if (isMountedRef.current && successCount > 0) {
        onNotify(`已批量拆书入库 ${successCount} 本热门作品`, 'success', {
          label: '前往融书台 →',
          onClick: onJumpToFusion,
        });
      }
    } finally {
      if (isMountedRef.current) {
        setBatchDeconstructing(false);
      }
    }
  }

  async function handleExportBooks(format: 'json' | 'csv' | 'md'): Promise<void> {
    if (visibleBooks.length === 0) {
      onNotify('当前没有可导出的书目数据', 'error');
      return;
    }
    setExportingFormat(format);
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      const modeName =
        radarMode === 'batch'
          ? '番茄全公开API聚合'
          : radarMode === 'category'
            ? `番茄分类-${FANQIE_CATEGORIES.find((c) => c.id === categoryId)?.name ?? categoryId}`
            : radarMode === 'search'
              ? `番茄公开搜书-${searchQuery}`
              : `番茄热榜-${channel}-${rankType}`;
      let content = '';
      if (format === 'json') {
        content = JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            mode: radarMode,
            totalBooks: visibleBooks.length,
            categoryStats: activeCategoryStats,
            tagStats: activeTagStats,
            ...(radarMode === 'batch' && cachedBatchResponse
              ? { sourceReports: cachedBatchResponse.sourceReports }
              : {}),
            books: visibleBooks,
          },
          null,
          2,
        );
      } else if (format === 'csv') {
        content = formatBooksCsv(visibleBooks);
      } else {
        content = formatBooksMarkdown(visibleBooks, activeCategoryStats, activeTagStats, modeName);
      }

      const res = await api.exportTextFile({
        defaultFileName: `${modeName}-${stamp}.${format}`,
        content,
        extension: format,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (!res.ok) {
        onNotify(`导出失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(`已导出 ${visibleBooks.length} 本书目数据至 ${res.data.savedPath}`, 'success');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      onNotify(err instanceof Error ? err.message : '导出书目异常', 'error');
    } finally {
      if (isMountedRef.current) {
        setExportingFormat(null);
      }
    }
  }

  async function handleImportTxtDeconstruct(): Promise<void> {
    setImportingTxt(true);
    try {
      const importRes = await api.importTextFile();
      if (!isMountedRef.current) {
        return;
      }
      if (!importRes.ok) {
        onNotify(`导入文本失败：${importRes.error.message}`, 'error');
        return;
      }
      if (!importRes.data) {
        return;
      }

      const { fileName, content } = importRes.data;
      const cleanTitle = fileName.replace(/\.(txt|md|json|csv)$/i, '').trim() || '本地导入样章';
      const abstractPreview = content.replace(/\s+/g, ' ').trim().slice(0, 180);

      const deconstructRes = await api.deconstructBook({
        book: {
          bookId: `local-import-${Date.now()}`,
          title: cleanTitle,
          author: '本地样章导入',
          category: '自定义拆书',
          tags: ['本地导入', '样章拆解'],
          abstract: abstractPreview || '本地导入的小说文本样本',
          sampleText: content,
        },
        useLlm: useLlmDeconstruct,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (deconstructRes.ok) {
        onBookDeconstructed(deconstructRes.data);
        onNotify(`已导入并拆书入库：${formatBookLabel(deconstructRes.data.title)}`, 'success', {
          label: '前往融书台 →',
          onClick: onJumpToFusion,
        });
      } else {
        onNotify(`本地 TXT 拆书失败：${deconstructRes.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '导入拆书过程发生异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setImportingTxt(false);
      }
    }
  }

  const busy = loading || batchLoading;
  const visibleCategoriesForTab = FANQIE_CATEGORIES.filter((c) => c.channel === categoryGender);
  const marketInsights = useMemo(() => buildMarketInsights(visibleBooks), [visibleBooks]);

  async function handleLaunchProjectFromTrend(): Promise<void> {
    if (visibleBooks.length === 0) return;
    setCreatingFromTrend(true);
    try {
      const topCat = activeCategoryStats[0]?.name ?? visibleBooks[0].category ?? '脑洞热榜';
      const topTags = activeTagStats.slice(0, 4).map((t) => t.name);
      const topBook = visibleBooks[0];
      const topFormula = marketInsights?.topPatterns[0]?.label ?? '强反差开局';
      await onCreateProjectFromTrend({
        title: `《${topCat}爆款新作：开局逆转全场》`,
        subtitle: `基于番茄热榜趋势孵化 · ${topCat} · ${topFormula}`,
        premise: `紧贴当前番茄「${topCat}」热门风向（对标《${topBook.title.replace(/[《》]/g, '')}》的高能节奏与「${topFormula}」钩子），开篇 300 字内直入强冲突现场并亮出差异化金手指，靠高频反转与爽点闭环快速立住追读。`,
        goldenFinger: `适配「${topCat}」题材的可视化量化/先知外挂（即时结算收益、每 1–2 章必有爽点兑现）`,
        styles: topTags.length > 0 ? topTags : [topCat, '爽文', '反套路'],
        targetPlatform: 'fanqie',
      });
    } finally {
      if (isMountedRef.current) {
        setCreatingFromTrend(false);
      }
    }
  }

  return (
    <div className="p-6 max-w-[1480px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-100">
              番茄小说热门 · 全公开 API 聚合雷达
            </h1>
            <span className="px-2 py-0.5 rounded-full text-xs font-mono tabular-nums bg-accent/15 text-accent border border-accent/30">
              拆书库 {deconstructedBooks.length} 本
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            聚合公开榜单（3 频道 × 6 榜）、31 大题材分类子榜与公开搜书接口，合规限频分页抓取、跨榜去重统计与一键导出。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {deconstructedBooks.length > 0 && (
            <button
              type="button"
              onClick={onJumpToFusion}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-cyber/10 hover:bg-cyber/20 text-cyber border border-cyber/30 transition-colors"
            >
              前往拆书与融书台
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleImportTxtDeconstruct()}
            disabled={importingTxt}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-panel hover:bg-panel/80 text-slate-200 border border-border transition-colors disabled:opacity-50"
          >
            {importingTxt ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-cyber" />
            ) : (
              <FileUp className="w-3.5 h-3.5 text-cyber" />
            )}
            导入本地 TXT 拆书
          </button>
        </div>
      </div>

      {/* 4 API Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-border rounded-2xl p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ranking', label: '官方全榜单', desc: '3频道 × 6榜' },
              { id: 'category', label: '31大分类子榜', desc: '按题材深挖' },
              { id: 'search', label: '公开搜书 API', desc: '全库关键词检索' },
              { id: 'batch', label: '一键全公开 API 批量聚合', desc: '多榜去重+趋势统计' },
            ] as const
          ).map((tab) => {
            const active = radarMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleModeSwitch(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border flex items-center gap-2 ${
                  active
                    ? 'bg-accent/15 text-orange-100 border-accent/50 shadow-sm'
                    : 'bg-transparent text-slate-400 border-transparent hover:bg-panel hover:text-slate-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] font-normal px-1.5 py-0.5 rounded ${
                    active ? 'bg-accent/25 text-orange-200' : 'bg-panel text-slate-500'
                  }`}
                >
                  {tab.desc}
                </span>
              </button>
            );
          })}
        </div>

        {/* Deconstruct engine mini toggle */}
        <div
          className="inline-flex items-center p-1 rounded-xl bg-panel border border-border"
          title={useLlmDeconstruct && !hasLlmConfigured ? '未配置 API Key 时自动回退本地拆书' : '选择拆书分析引擎'}
        >
          <button
            type="button"
            onClick={() => setUseLlmDeconstruct(false)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
              !useLlmDeconstruct ? 'bg-surface text-slate-100' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Zap className="w-3 h-3 text-accent" />
            本地拆书
          </button>
          <button
            type="button"
            onClick={() => setUseLlmDeconstruct(true)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
              useLlmDeconstruct ? 'bg-surface text-cyber' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cpu className="w-3 h-3" />
            LLM
          </button>
        </div>
      </div>

      {/* Mode-Specific Control Panel */}
      {radarMode === 'ranking' && (
        <div className="bg-surface border border-border rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* 3 Channels */}
            <div className="inline-flex items-center p-1 rounded-xl bg-panel border border-border">
              {FANQIE_CHANNEL_META.map((item) => {
                const active = channel === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => handleChannelChange(item.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      active ? 'bg-accent text-white shadow-sm' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* 6 Rank types */}
            <div className="flex flex-wrap items-center gap-1.5">
              {FANQIE_RANK_META.map((item) => {
                const active = rankType === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => handleRankTypeChange(item.value)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-accent/15 text-orange-200 border-accent/50'
                        : 'bg-panel text-slate-400 border-border hover:text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Local filter */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="按书名、作者、题材、标签实时过滤当前榜单…"
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-panel border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70"
              />
              {keyword && (
                <button
                  type="button"
                  onClick={() => setKeyword('')}
                  aria-label="清空过滤词"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Depth selector */}
            <div className="inline-flex items-center gap-1.5 text-xs text-slate-400">
              <span>抓取深度</span>
              <div className="inline-flex items-center p-1 rounded-xl bg-panel border border-border">
                {[1, 2, 3].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPages(p)}
                    className={`px-2.5 py-1 rounded-lg font-mono tabular-nums text-xs font-medium ${
                      pages === p ? 'bg-surface text-cyber' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {p * 30}本
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSingleRefresh}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/20 transition-colors disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              抓取当前榜单
            </button>
          </div>
        </div>
      )}

      {radarMode === 'category' && (
        <div className="bg-surface border border-border rounded-2xl p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center p-1 rounded-xl bg-panel border border-border">
              {(
                [
                  { value: 'male', label: '男频 17 大分类' },
                  { value: 'female', label: '女频 14 大分类' },
                ] as const
              ).map((g) => (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => {
                    setCategoryGender(g.value);
                    const first = FANQIE_CATEGORIES.find((c) => c.channel === g.value);
                    if (first) {
                      handleSelectCategory(first.id, first.channel);
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    categoryGender === g.value
                      ? 'bg-accent text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-1 rounded-xl bg-panel border border-border">
                {[1, 2, 3].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPages(p)}
                    className={`px-2.5 py-1 rounded-lg font-mono tabular-nums text-xs font-medium ${
                      pages === p ? 'bg-surface text-cyber' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {p * 30}本
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleSingleRefresh}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                刷新该分类
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {visibleCategoriesForTab.map((cat) => {
              const active = categoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  title={cat.desc}
                  onClick={() => handleSelectCategory(cat.id, cat.channel)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-cyber/15 text-cyber border-cyber/50 shadow-sm'
                      : 'bg-panel text-slate-300 border-border hover:border-slate-500'
                  }`}
                >
                  {cat.name}
                  <span className="ml-1 text-[10px] font-mono text-slate-500">#{cat.id}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {radarMode === 'search' && (
        <div className="bg-surface border border-border rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-cyber absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="输入任意题材、人设或关键词，直接调用番茄公开搜书 API…"
                className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-panel border border-border text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="清空搜索词"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleSearchSubmit()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/20 transition-colors disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              公开 API 搜书
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500">热词直达：</span>
            {SEARCH_QUICK_KEYWORDS.map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => handleSearchSubmit(kw)}
                className="px-2.5 py-1 rounded-lg text-xs bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors"
              >
                {kw}
              </button>
            ))}
          </div>
        </div>
      )}

      {radarMode === 'batch' && (
        <div className="bg-surface border border-border rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/80">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center">
                <Layers className="w-4 h-4 text-accent" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  全公开 API 批量聚合配置器（限频并发 ≤ 2 · 自动去重合并多榜来源）
                </h2>
                <p className="text-xs text-slate-400">
                  自由组合公开榜单与 31 个题材分类子榜，一键全量采集热门书目元数据并分析题材/标签趋势。
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyBatchPreset('male-all')}
                className="px-2.5 py-1 rounded-lg text-xs bg-panel hover:bg-canvas text-slate-200 border border-border"
              >
                男频全榜包
              </button>
              <button
                type="button"
                onClick={() => applyBatchPreset('female-all')}
                className="px-2.5 py-1 rounded-lg text-xs bg-panel hover:bg-canvas text-slate-200 border border-border"
              >
                女频全榜包
              </button>
              <button
                type="button"
                onClick={() => applyBatchPreset('core-all')}
                className="px-2.5 py-1 rounded-lg text-xs bg-panel hover:bg-canvas text-slate-200 border border-border"
              >
                全站三频道核心榜
              </button>
              <button
                type="button"
                onClick={() => applyBatchPreset('hot-mega')}
                className="px-2.5 py-1 rounded-lg text-xs bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 font-medium"
              >
                全公开爆款大礼包
              </button>
              <button
                type="button"
                onClick={() => applyBatchPreset('clear')}
                className="px-2.5 py-1 rounded-lg text-xs bg-panel hover:bg-canvas text-slate-400 border border-border"
              >
                清空
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Channels + Rank Types */}
            <div className="lg:col-span-5 space-y-3 p-3.5 rounded-xl bg-panel/60 border border-border">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">1. 选择公开榜单频道</span>
                <div className="flex flex-wrap gap-1.5">
                  {FANQIE_CHANNEL_META.map((item) => {
                    const checked = batchChannels.includes(item.value);
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => toggleBatchChannel(item.value)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border transition-colors ${
                          checked
                            ? 'bg-accent/15 text-orange-100 border-accent/50'
                            : 'bg-surface text-slate-400 border-border hover:text-slate-200'
                        }`}
                      >
                        {checked ? <CheckSquare className="w-3.5 h-3.5 text-accent" /> : <Square className="w-3.5 h-3.5" />}
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">2. 选择榜单维度（rank_list/v2）</span>
                <div className="flex flex-wrap gap-1.5">
                  {FANQIE_RANK_META.map((item) => {
                    const checked = batchRankTypes.includes(item.value);
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => toggleBatchRank(item.value)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                          checked
                            ? 'bg-accent/15 text-orange-100 border-accent/50'
                            : 'bg-surface text-slate-400 border-border hover:text-slate-200'
                        }`}
                      >
                        {checked ? <CheckSquare className="w-3 h-3 text-accent" /> : <Square className="w-3 h-3" />}
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Category Sub-rankings */}
            <div className="lg:col-span-7 space-y-2 p-3.5 rounded-xl bg-panel/60 border border-border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">
                  3. 附加分类子榜（new_category/book_list/v1 · 已选 {batchCategoryIds.length} 个）
                </span>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setBatchCategoryIds(FANQIE_CATEGORIES.map((c) => c.id))}
                    className="text-cyber hover:underline"
                  >
                    全选 31 分类
                  </button>
                  <button
                    type="button"
                    onClick={() => setBatchCategoryIds([])}
                    className="text-slate-400 hover:text-slate-200"
                  >
                    取消分类
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-[120px] overflow-y-auto pr-1">
                {FANQIE_CATEGORIES.map((cat) => {
                  const checked = batchCategoryIds.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleBatchCategory(cat.id)}
                      className={`px-2 py-1 rounded-lg text-[11px] border transition-colors ${
                        checked
                          ? 'bg-cyber/15 text-cyber border-cyber/45 font-medium'
                          : 'bg-surface text-slate-400 border-border hover:text-slate-200'
                      }`}
                    >
                      {cat.channel === 'female' ? '女·' : '男·'}
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span>
                本次将调度{' '}
                <strong className="font-mono tabular-nums text-accent">{plannedBatchApiCount}</strong>{' '}
                个公开接口
              </span>
              <div className="inline-flex items-center gap-1.5">
                <span>每源深度</span>
                {[1, 2].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setBatchPagesPerSource(p)}
                    className={`px-2 py-0.5 rounded font-mono tabular-nums border ${
                      batchPagesPerSource === p
                        ? 'bg-cyber/15 text-cyber border-cyber/40'
                        : 'bg-panel text-slate-400 border-border'
                    }`}
                  >
                    {p * 30}本
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="可选：聚合后按关键词筛选…"
                className="px-3 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70 w-[200px]"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleRunBatchFetch(false)}
                disabled={batchLoading || plannedBatchApiCount === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/25 transition-colors disabled:opacity-50"
              >
                {batchLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Radar className="w-4 h-4" />
                )}
                {batchLoading ? '正在合规限频聚合抓取…' : '一键抓取全部已选 API'}
              </button>
              <button
                type="button"
                onClick={() => void handleRunBatchFetch(true)}
                disabled={batchLoading || plannedBatchApiCount === 0}
                title="跳过 3 分钟缓存强制重新请求所有已选接口"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                强制刷新
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status Banner + Batch Export + Batch Deconstruct Bar */}
      {(radarMode === 'batch' ? cachedBatchResponse : cachedResponse) && (
        <div className="bg-surface/90 border border-border rounded-xl px-4 py-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
              {radarMode === 'batch' && cachedBatchResponse ? (
                <>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                    <Layers className="w-3.5 h-3.5" />
                    已聚合 {cachedBatchResponse.sourceReports.length} 个公开接口
                  </span>
                  <span className="font-mono tabular-nums text-slate-300">
                    去重后 {cachedBatchResponse.uniqueCount} 本（原始 {cachedBatchResponse.rawTotalCount} 条 · 耗时 {cachedBatchResponse.durationMs}ms）
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowBatchDiagnostics((prev) => !prev)}
                    className="text-cyber hover:underline text-[11px]"
                  >
                    {showBatchDiagnostics ? '收起接口状态明细' : '查看接口状态明细'}
                  </button>
                </>
              ) : cachedResponse ? (
                <>
                  {cachedResponse.source === 'live-api' && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                      <Wifi className="w-3.5 h-3.5" />
                      实时接口
                    </span>
                  )}
                  {cachedResponse.source === 'cached' && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30 shrink-0">
                      <Database className="w-3.5 h-3.5" />
                      内存缓存
                    </span>
                  )}
                  {cachedResponse.source === 'offline-snapshot' && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
                      <WifiOff className="w-3.5 h-3.5" />
                      离线热榜快照
                    </span>
                  )}
                  <span
                    className="font-mono text-slate-400 truncate max-w-[460px]"
                    title={cachedResponse.apiEndpoint}
                  >
                    {cachedResponse.apiEndpoint}
                  </span>
                </>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-400 mr-1">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                {formatFetchTime(
                  radarMode === 'batch'
                    ? cachedBatchResponse?.fetchedAt ?? ''
                    : cachedResponse?.fetchedAt ?? '',
                )}
                <span className="text-slate-200 ml-1">显示 {visibleBooks.length} 本</span>
              </span>

              <button
                type="button"
                onClick={() => void handleBatchDeconstructTop5()}
                disabled={batchDeconstructing || visibleBooks.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-accent/15 hover:bg-accent/25 text-orange-200 border border-accent/40 transition-colors disabled:opacity-50"
              >
                {batchDeconstructing ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                批量拆书 Top5
              </button>

              {(['json', 'csv', 'md'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => void handleExportBooks(fmt)}
                  disabled={exportingFormat !== null || visibleBooks.length === 0}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono uppercase bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors disabled:opacity-50"
                >
                  {exportingFormat === fmt ? (
                    <Loader2 className="w-3 h-3 animate-spin text-cyber" />
                  ) : (
                    <Download className="w-3 h-3 text-cyber" />
                  )}
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          {/* Batch Per-Endpoint Diagnostic Chips */}
          {radarMode === 'batch' && cachedBatchResponse && showBatchDiagnostics && (
            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-border/60">
              {cachedBatchResponse.sourceReports.map((rep) => {
                const badgeClass =
                  rep.status === 'live-api'
                    ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                    : rep.status === 'cached'
                      ? 'bg-sky-500/10 text-sky-300 border-sky-500/30'
                      : rep.status === 'offline-snapshot'
                        ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                        : 'bg-rose-500/10 text-rose-300 border-rose-500/30';
                return (
                  <span
                    key={rep.id}
                    title={rep.error || rep.endpoint}
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] border font-mono tabular-nums ${badgeClass}`}
                  >
                    <span className="font-sans">{rep.label}</span>
                    <span>{rep.count}本</span>
                  </span>
                );
              })}
            </div>
          )}

          {/* Trend Analytics Bar (Clickable Category / Tag Filters) */}
          {(activeCategoryStats.length > 0 || activeTagStats.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60 text-[11px]">
              <span className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                <Tag className="w-3 h-3 text-cyber" />
                热门趋势分布：
              </span>
              {activeCategoryStats.slice(0, 8).map((stat) => {
                const selected = trendFilter === stat.name;
                return (
                  <button
                    key={`cat-${stat.name}`}
                    type="button"
                    onClick={() => setTrendFilter(selected ? '' : stat.name)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border transition-colors ${
                      selected
                        ? 'bg-accent text-white border-accent'
                        : 'bg-panel text-slate-300 border-border hover:border-slate-500'
                    }`}
                  >
                    <span>{stat.name}</span>
                    <span className="font-mono tabular-nums opacity-75">{stat.count}</span>
                  </button>
                );
              })}
              {trendFilter && (
                <button
                  type="button"
                  onClick={() => setTrendFilter('')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 border border-rose-500/30"
                >
                  <X className="w-3 h-3" />
                  清除趋势筛选
                </button>
              )}
            </div>
          )}

          {(radarMode === 'batch' ? cachedBatchResponse?.warning : cachedResponse?.warning) && (
            <div className="flex items-start gap-2 pt-2 border-t border-border/60 text-xs text-amber-300/90">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
              <span>
                {radarMode === 'batch' ? cachedBatchResponse?.warning : cachedResponse?.warning}
              </span>
            </div>
          )}

          {/* Market Trend Insights & Title Formula Panel */}
          {marketInsights && (
            <div className="pt-2.5 border-t border-border/60 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowInsights((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 font-semibold text-cyber hover:underline"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {showInsights ? '收起爆款选品洞察' : '展开爆款选品洞察'}
                  </button>
                  <span className="font-mono tabular-nums text-slate-400">
                    均分 <strong className="text-amber-300">{marketInsights.avgScore}</strong> · ≥9.3 高分{' '}
                    <strong className="text-emerald-300">{marketInsights.highScoreCount}</strong> 本 · 连载占比{' '}
                    <strong className="text-slate-200">{marketInsights.ongoingPct}%</strong>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void handleLaunchProjectFromTrend()}
                  disabled={creatingFromTrend}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
                >
                  {creatingFromTrend ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  按当前热榜趋势一键建新书
                </button>
              </div>

              {showInsights && marketInsights.topPatterns.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-2">
                  {marketInsights.topPatterns.map((pat) => (
                    <div
                      key={pat.label}
                      className="p-2.5 rounded-lg bg-panel/75 border border-border/80 space-y-1 text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold text-slate-200 truncate">{pat.label}</span>
                        <span className="font-mono tabular-nums text-accent font-bold shrink-0">
                          {pat.count}本
                        </span>
                      </div>
                      <p className="text-slate-400 truncate" title={pat.sampleTitle}>
                        例：{pat.sampleTitle}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Error State */}
      {fetchError && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{fetchError}</span>
          </div>
          <button
            type="button"
            onClick={() =>
              radarMode === 'batch' ? void handleRunBatchFetch(true) : handleSingleRefresh()
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/20 hover:bg-rose-500/30 text-rose-100"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            重试抓取
          </button>
        </div>
      )}

      {/* Content Area */}
      {busy && visibleBooks.length === 0 ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="p-5 rounded-2xl bg-surface border border-border animate-pulse space-y-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-panel" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-2/3 rounded bg-panel" />
                  <div className="h-3 w-1/3 rounded bg-panel/70" />
                </div>
              </div>
              <div className="h-10 w-full rounded bg-panel/60" />
              <div className="flex gap-2">
                <div className="h-5 w-14 rounded bg-panel/70" />
                <div className="h-5 w-14 rounded bg-panel/70" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleBooks.length === 0 ? (
        <div className="py-16 text-center rounded-2xl border border-dashed border-border bg-surface/50 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-panel border border-border mx-auto flex items-center justify-center">
            <Flame className="w-6 h-6 text-slate-500" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-200">
              {radarMode === 'batch' && !cachedBatchResponse
                ? '尚未执行全公开 API 批量聚合'
                : '未匹配到符合条件的热榜作品'}
            </p>
            <p className="text-xs text-slate-400">
              {radarMode === 'batch' && !cachedBatchResponse
                ? '在上方勾选需要采集的榜单与题材分类，点击「一键抓取全部已选 API」即可批量汇总。'
                : '可以清空筛选关键词重新抓取，或直接导入本地 TXT 样本进行拆书分析。'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            {radarMode === 'batch' ? (
              <button
                type="button"
                onClick={() => void handleRunBatchFetch(false)}
                disabled={plannedBatchApiCount === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-accent text-white hover:bg-orange-500 disabled:opacity-50"
              >
                <Radar className="w-3.5 h-3.5" />
                立即开始全公开 API 抓取
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setKeyword('');
                  setTrendFilter('');
                  handleSingleRefresh();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-accent text-white hover:bg-orange-500"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                重置筛选并抓取
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {visibleBooks.map((book) => {
              const isAdded = deconstructedIdSet.has(book.bookId);
              const isDeconstructing = deconstructingIds.includes(book.bookId);
              const multiHits = book.matchedSources?.length ?? 0;
              return (
                <article
                  key={book.bookId}
                  className={`p-5 rounded-2xl border transition-all flex flex-col justify-between gap-4 ${
                    isAdded
                      ? 'bg-surface border-emerald-500/35'
                      : multiHits >= 2
                        ? 'bg-surface border-accent/40'
                        : 'bg-surface border-border hover:border-slate-600'
                  }`}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveDirectoryBook(book)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveDirectoryBook(book);
                      }
                    }}
                    title="点击查看完整简介与公开章节目录"
                    className="group space-y-3 cursor-pointer text-left focus:outline-none"
                  >
                    {/* Top Row */}
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center font-mono tabular-nums text-sm font-bold shrink-0 ${getRankMedalClass(
                          book.rankPosition,
                        )}`}
                      >
                        #{book.rankPosition}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-slate-100 group-hover:text-accent transition-colors leading-snug truncate">
                            {book.title}
                          </h3>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium border shrink-0 ${
                              book.status === '连载中'
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                            }`}
                          >
                            {book.status}
                          </span>
                          {multiHits >= 2 && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-accent/20 text-orange-200 border border-accent/45 shrink-0">
                              跨 {multiHits} 榜霸榜
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
                          <span>{book.author}</span>
                          <span className="text-slate-600">·</span>
                          <span className="text-cyber">{book.category}</span>
                        </div>
                      </div>
                    </div>

                    {/* Matched Public API Sources */}
                    {book.matchedSources && book.matchedSources.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {book.matchedSources.slice(0, 4).map((src) => (
                          <span
                            key={`${book.bookId}-${src}`}
                            className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyber/10 text-sky-200 border border-cyber/25"
                          >
                            {src}
                          </span>
                        ))}
                        {book.matchedSources.length > 4 && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono text-slate-400">
                            +{book.matchedSources.length - 4} 榜
                          </span>
                        )}
                      </div>
                    )}

                    {/* Metrics Row */}
                    <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-panel border border-border text-amber-300">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {book.score.toFixed(1)}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-panel border border-border text-orange-200">
                        <Flame className="w-3.5 h-3.5 text-accent" />
                        {book.readCountText}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-panel border border-border text-slate-300">
                        <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                        {book.wordCountText}
                      </span>
                    </div>

                    {/* Tags */}
                    {book.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {book.tags.map((tag) => (
                          <span
                            key={`${book.bookId}-${tag}`}
                            className="px-2 py-0.5 rounded-md text-[11px] bg-panel/90 text-slate-300 border border-border/80"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Abstract */}
                    <p className="text-xs leading-relaxed text-slate-400 line-clamp-3">
                      {book.abstract}
                    </p>
                  </div>

                  {/* Card Footer CTA */}
                  <div className="pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-mono text-slate-500">ID: {book.bookId}</span>
                      <button
                        type="button"
                        onClick={() => setActiveDirectoryBook(book)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-cyber border border-cyber/35 transition-colors"
                      >
                        <ListOrdered className="w-3.5 h-3.5" />
                        查看章节
                      </button>
                      <button
                        type="button"
                        onClick={() => setCompanionSeedBook(book)}
                        title="以此书为主书，自动推荐相近高分书目一起融书"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-accent/10 hover:bg-accent/20 text-accent border border-accent/35 transition-colors"
                      >
                        <GitMerge className="w-3.5 h-3.5" />
                        推荐融书
                      </button>
                    </div>

                    {isAdded ? (
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          已在拆书库
                        </span>
                        <button
                          type="button"
                          onClick={onJumpToFusion}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-cyber border border-border transition-colors"
                        >
                          去融书台
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleDeconstructBook(book)}
                        disabled={isDeconstructing}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-accent/90 hover:bg-accent text-white transition-colors disabled:opacity-60"
                      >
                        {isDeconstructing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        {isDeconstructing ? '正在拆书分析…' : '一键拆书入库'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Load Next Page CTA for single-API paginated modes */}
          {radarMode !== 'batch' && cachedResponse?.hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleLoadNextPage}
                disabled={loadingMore}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-panel hover:bg-surface text-cyber border border-cyber/35 transition-colors disabled:opacity-50"
              >
                {loadingMore ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                {loadingMore
                  ? '正在拉取下一页…'
                  : `加载下一页（当前偏移 offset=${cachedResponse.nextOffset ?? visibleBooks.length}）`}
              </button>
            </div>
          )}
        </>
      )}

      {/* Book Detail & Public Chapter Directory Drawer */}
      {activeDirectoryBook && (
        <FanqieBookDrawer
          api={api}
          book={activeDirectoryBook}
          isDeconstructed={deconstructedIdSet.has(activeDirectoryBook.bookId)}
          isDeconstructing={deconstructingIds.includes(activeDirectoryBook.bookId)}
          onClose={() => setActiveDirectoryBook(null)}
          onDeconstructBook={handleDeconstructBook}
          onRecommendFusion={(targetBook) => setCompanionSeedBook(targetBook)}
          onJumpToFusion={onJumpToFusion}
          onNotify={onNotify}
        />
      )}

      {/* Smart Similar Book Recommender Modal for Fusion */}
      {companionSeedBook && (
        <FusionCompanionModal
          api={api}
          seedBook={{
            bookId: companionSeedBook.bookId,
            title: companionSeedBook.title,
            author: companionSeedBook.author,
            category: companionSeedBook.category,
            tags: companionSeedBook.tags,
            abstract: companionSeedBook.abstract,
            channel: companionSeedBook.channel,
          }}
          candidatePool={rawBooks}
          deconstructedBooks={deconstructedBooks}
          useLlmDeconstruct={useLlmDeconstruct}
          confirmLabel="一键拆书并去融书台"
          onBookDeconstructed={onBookDeconstructed}
          onConfirmFusionSelection={onJumpToFusionWithBooks}
          onClose={() => setCompanionSeedBook(null)}
          onNotify={(msg, lvl) => onNotify(msg, lvl)}
        />
      )}
    </div>
  );
}
