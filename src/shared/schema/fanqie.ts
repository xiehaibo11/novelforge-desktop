// 番茄数据契约：榜单、书籍、批量抓取、阅读器与 API 配置。
export type FanqieChannel = 'male' | 'female' | 'featured';
export type FanqieRankType = 'read' | 'new' | 'hot' | 'complete' | 'rising' | 'curated';
export type FanqieApiMode = 'ranking' | 'category' | 'search';
export type BookDataSource = 'live-api' | 'cached' | 'offline-snapshot' | 'local-import';

export interface FanqieCategoryItem {
  readonly id: string;
  readonly name: string;
  readonly channel: 'male' | 'female';
  readonly desc: string;
}

export interface FanqieTrendStat {
  readonly name: string;
  readonly count: number;
}

export interface FanqieBook {
  bookId: string;
  title: string;
  author: string;
  category: string;
  tags: string[];
  abstract: string;
  score: number;
  readCountText: string;
  wordCountText: string;
  status: '连载中' | '已完结';
  rankPosition: number;
  channel: FanqieChannel;
  rankType: FanqieRankType;
  source: BookDataSource;
  sampleText?: string;
  coverUrl?: string;
  sourceLabel?: string;
  matchedSources?: string[];
  addBookshelfCount?: number;
  hotValue?: number;
}

export interface FanqieFetchRequest {
  channel: FanqieChannel;
  rankType: FanqieRankType;
  limit?: number;
  offset?: number;
  pages?: number;
  mode?: FanqieApiMode;
  categoryId?: string;
  keyword?: string;
  forceRefresh?: boolean;
}

export interface FanqieFetchResponse {
  books: FanqieBook[];
  fetchedAt: string;
  source: 'live-api' | 'cached' | 'offline-snapshot';
  apiEndpoint: string;
  mode?: FanqieApiMode;
  hasMore?: boolean;
  nextOffset?: number;
  categoryStats?: FanqieTrendStat[];
  tagStats?: FanqieTrendStat[];
  warning?: string;
}

export interface FanqieBatchRequest {
  channels: FanqieChannel[];
  rankTypes: FanqieRankType[];
  categoryIds: string[];
  pagesPerSource?: number;
  limitPerPage?: number;
  keyword?: string;
  forceRefresh?: boolean;
}

export interface FanqieBatchSourceReport {
  id: string;
  label: string;
  apiType: 'ranking' | 'category';
  endpoint: string;
  status: 'live-api' | 'cached' | 'offline-snapshot' | 'failed';
  count: number;
  error?: string;
}

export interface FanqieBatchResponse {
  books: FanqieBook[];
  rawTotalCount: number;
  uniqueCount: number;
  sourceReports: FanqieBatchSourceReport[];
  categoryStats: FanqieTrendStat[];
  tagStats: FanqieTrendStat[];
  fetchedAt: string;
  durationMs: number;
  warning?: string;
}

export interface FanqieChapterMeta {
  readonly itemId: string;
  readonly order: number;
  readonly title: string;
  readonly volumeName: string;
  readonly publishedAt?: string;
  readonly isFreeWebPreview: boolean;
  readonly needPay: boolean;
  readonly readerUrl: string;
}

export interface FanqieBookDirectoryResponse {
  readonly bookId: string;
  readonly bookUrl: string;
  readonly volumes: readonly string[];
  readonly chapters: readonly FanqieChapterMeta[];
  readonly totalChapters: number;
  readonly freePreviewCount: number;
  readonly latestChapterTitle?: string;
  readonly latestUpdatedAt?: string;
  readonly source: 'live-api' | 'cached' | 'offline-snapshot';
  readonly fetchedAt: string;
  readonly warning?: string;
}

export interface FanqieAuthSessionStatus {
  readonly loggedIn: boolean;
  readonly cookieCount: number;
  readonly checkedAt: string;
  readonly note: string;
}

export interface ReaderBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface OpenReaderRequest {
  readonly url: string;
  readonly bounds: ReaderBounds;
}

export interface FanqieApiConfig {
  rankingApiTemplate: string;
  categoryApiTemplate?: string;
  searchApiTemplate?: string;
  timeoutMs: number;
  minIntervalMs: number;
  enableOfflineFallback: boolean;
}
