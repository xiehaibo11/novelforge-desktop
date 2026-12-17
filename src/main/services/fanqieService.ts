import type {
  FanqieApiConfig,
  FanqieBatchRequest,
  FanqieBatchResponse,
  FanqieBookDirectoryResponse,
  FanqieFetchRequest,
  FanqieFetchResponse,
  FusionRecommendRequest,
  FusionRecommendResponse,
} from '../../shared/types';
import { DEFAULT_MAX_RETRIES, DEFAULT_RETRY_BASE_DELAY_MS } from './fanqie/constants';
import { fetchAllPublicApis } from './fanqie/batch';
import { fetchBookDirectory } from './fanqie/directory';
import { decodeFanqiePuaText } from './fanqie/puaDecode';
import { fetchRanking } from './fanqie/ranking';
import { recommendFusionCompanions } from './fanqie/fusion';
import type { FanqieRuntime } from './fanqie/runtime';

export interface FanqieServiceOptions {
  maxRetries?: number;
  retryBaseDelayMs?: number;
  /** 可选：使用 Electron 官方登录分区会话拉取公开目录，以便已开通 SVIP 的账号同步真实解锁状态 */
  directoryFetcher?: (url: string, init: RequestInit) => Promise<Response>;
}

export class FanqieService {
  private readonly runtime: FanqieRuntime;

  public constructor(
    getConfig: () => Promise<FanqieApiConfig>,
    options?: FanqieServiceOptions,
  ) {
    this.runtime = {
      getConfig,
      maxRetries: options?.maxRetries ?? DEFAULT_MAX_RETRIES,
      retryBaseDelayMs: options?.retryBaseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS,
      directoryFetcher: options?.directoryFetcher,
      cache: new Map(),
      directoryCache: new Map(),
      nextAllowedAt: 0,
    };
  }

  public clearDirectoryCache(): void {
    this.runtime.directoryCache.clear();
  }

  public decodeFanqiePuaText(raw: string): string {
    return decodeFanqiePuaText(raw);
  }

  public async fetchRanking(req: FanqieFetchRequest): Promise<FanqieFetchResponse> {
    return fetchRanking(this.runtime, req);
  }

  public async fetchAllPublicApis(req: FanqieBatchRequest): Promise<FanqieBatchResponse> {
    return fetchAllPublicApis(this.runtime, req);
  }

  /**
   * 获取番茄小说公开章节目录元数据（严格仅读取公开目录，不绕过付费或抓取受保护正文）。
   */
  public async fetchBookDirectory(
    rawBookId: string,
    forceRefresh = false,
  ): Promise<FanqieBookDirectoryResponse> {
    return fetchBookDirectory(this.runtime, rawBookId, forceRefresh);
  }

  /**
   * 依据用户选中的单本主书，自动分析题材/标签/核心意象，从本地书池 + 番茄公开分类与搜书接口
   * 智能推荐高契合度相近/互补融书搭档，供用户自由勾选进入融书台。
   */
  public async recommendFusionCompanions(
    req: FusionRecommendRequest,
    deconstructedBookIds: ReadonlySet<string> = new Set(),
  ): Promise<FusionRecommendResponse> {
    return recommendFusionCompanions(this.runtime, req, deconstructedBookIds);
  }
}
