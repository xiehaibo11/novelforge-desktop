import {
  BATCH_CONCURRENCY,
  CACHE_TTL_MS,
  DEFAULT_TIMEOUT_MS,
  MAX_CACHE_ENTRIES,
} from './titleCheck/constants';
import type {
  TitleConflictMatch,
  TitleSourceCheckDetail,
  TitleUniquenessReport,
  TitleUniquenessStatus,
} from '../../shared/types';
import type {
  LocalTitleEntry,
  RemoteCacheEntry,
  RemoteSourceResult,
  TitleCheckRuntime,
  TitleCheckServiceOptions,
} from './titleCheck/types';
import { normalizeBookTitle } from './titleCheck/normalize';
import { checkFanqie, checkZongheng } from './titleCheck/remoteSources';
import { checkBaike, checkWebIndex } from './titleCheck/webSources';
import { checkLocalLibrary } from './titleCheck/localSource';

export { detectSourceTitleLeak } from './titleCheck/sourceLeak';
export type { LocalTitleEntry, TitleCheckServiceOptions } from './titleCheck/types';
export {
  computeTitleSimilarity,
  isEffectiveExactTitleMatch,
  normalizeBookTitle,
} from './titleCheck/normalize';

export class TitleCheckService {
  private readonly timeoutMs: number;
  private readonly getLocalTitles: () => Promise<readonly LocalTitleEntry[]>;
  private readonly getFanqieSearchTemplate: () => Promise<string | undefined>;
  private readonly remoteCache = new Map<string, RemoteCacheEntry>();
  private readonly runtime: TitleCheckRuntime;

  public constructor(options?: TitleCheckServiceOptions) {
    this.timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.getLocalTitles = options?.getLocalTitles ?? (async () => []);
    this.getFanqieSearchTemplate = options?.getFanqieSearchTemplate ?? (async () => undefined);
    this.runtime = {
      timeoutMs: this.timeoutMs,
      getLocalTitles: this.getLocalTitles,
      getFanqieSearchTemplate: this.getFanqieSearchTemplate,
    };
  }

  private async checkFanqie(cleanTitle: string, targetNorm: string): Promise<RemoteSourceResult> {
    return checkFanqie(this.runtime, cleanTitle, targetNorm);
  }

  private async checkZongheng(cleanTitle: string, targetNorm: string): Promise<RemoteSourceResult> {
    return checkZongheng(this.runtime, cleanTitle, targetNorm);
  }

  private async checkBaike(cleanTitle: string, targetNorm: string): Promise<RemoteSourceResult> {
    return checkBaike(this.runtime, cleanTitle, targetNorm);
  }

  private async checkWebIndex(cleanTitle: string, targetNorm: string): Promise<RemoteSourceResult> {
    return checkWebIndex(this.runtime, cleanTitle, targetNorm);
  }

  private async checkLocalLibrary(targetNorm: string): Promise<RemoteSourceResult> {
    return checkLocalLibrary(this.runtime, targetNorm);
  }

  private setCacheEntry(key: string, entry: RemoteCacheEntry): void {
    const now = Date.now();
    for (const [k, v] of this.remoteCache.entries()) {
      if (v.expiresAt <= now) {
        this.remoteCache.delete(k);
      }
    }
    if (this.remoteCache.has(key)) {
      this.remoteCache.delete(key);
    }
    while (this.remoteCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = this.remoteCache.keys().next().value;
      if (oldest === undefined) {
        break;
      }
      this.remoteCache.delete(oldest);
    }
    this.remoteCache.set(key, entry);
  }

  public async checkTitleUniqueness(
    rawTitle: string,
    forceRefresh = false,
  ): Promise<TitleUniquenessReport> {
    const cleanTitle = rawTitle.replace(/^《|》$/g, '').trim();
    const normalizedTitle = normalizeBookTitle(cleanTitle);
    const checkedAt = new Date().toISOString();

    if (normalizedTitle.length === 0) {
      return {
        title: rawTitle,
        normalizedTitle: '',
        status: 'offline-unchecked',
        maxSimilarity: 0,
        exactMatches: [],
        similarMatches: [],
        checkedSources: [],
        checkedAt,
        summary: '书名为空，无法执行全网查重。',
      };
    }

    const localResultPromise = this.checkLocalLibrary(normalizedTitle);
    let remoteDetails: TitleSourceCheckDetail[];
    let remoteMatches: TitleConflictMatch[];

    const cached = !forceRefresh ? this.remoteCache.get(normalizedTitle) : undefined;
    if (cached && cached.expiresAt > Date.now()) {
      remoteDetails = cached.details;
      remoteMatches = cached.matches;
    } else {
      const [fanqieRes, zonghengRes, baikeRes, webIdxRes] = await Promise.all([
        this.checkFanqie(cleanTitle, normalizedTitle),
        this.checkZongheng(cleanTitle, normalizedTitle),
        this.checkBaike(cleanTitle, normalizedTitle),
        this.checkWebIndex(cleanTitle, normalizedTitle),
      ]);
      remoteDetails = [
        fanqieRes.detail,
        zonghengRes.detail,
        baikeRes.detail,
        webIdxRes.detail,
      ];
      remoteMatches = [
        ...fanqieRes.matches,
        ...zonghengRes.matches,
        ...baikeRes.matches,
        ...webIdxRes.matches,
      ];
      if (remoteDetails.some((d) => d.ok)) {
        this.setCacheEntry(normalizedTitle, {
          details: remoteDetails,
          matches: remoteMatches,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
      }
    }

    const localRes = await localResultPromise;
    const allDetails = [...remoteDetails, localRes.detail];
    const allMatches = [...localRes.matches, ...remoteMatches].sort(
      (a, b) => b.similarity - a.similarity,
    );

    const exactMatches = allMatches.filter((m) => m.matchType === 'exact');
    const similarMatches = allMatches.filter((m) => m.matchType === 'similar');
    const maxSimilarity = allMatches.length > 0 ? allMatches[0].similarity : 0;
    const onlineOkCount = remoteDetails.filter((d) => d.ok).length;

    let status: TitleUniquenessStatus;
    let summary: string;

    if (exactMatches.length > 0) {
      status = 'duplicate';
      const sources = Array.from(new Set(exactMatches.map((m) => m.sourceLabel))).join('、');
      summary = `检测到同名冲突（命中：${sources}），不可直接使用，请更换全网唯一书名。`;
    } else if (similarMatches.length > 0) {
      status = 'similar';
      const top = similarMatches[0];
      summary = `存在高度近似书名《${top.matchedTitle}》（${top.sourceLabel} · 相似度 ${top.similarity}%），建议微调差异化。`;
    } else if (onlineOkCount === 0) {
      status = 'offline-unchecked';
      summary = '当前网络离线，已通过本地书库与拆书库查重；联网后可复查全网平台。';
    } else {
      status = 'unique';
      summary = `已通过 ${onlineOkCount}/4 个全网公开数据源与本地拆书库校验，未发现重名或高危撞名。`;
    }

    return {
      title: rawTitle,
      normalizedTitle,
      status,
      maxSimilarity,
      exactMatches,
      similarMatches,
      checkedSources: allDetails,
      checkedAt,
      summary,
    };
  }

  public async checkTitlesBatch(
    rawTitles: readonly string[],
    forceRefresh = false,
  ): Promise<TitleUniquenessReport[]> {
    const results: TitleUniquenessReport[] = new Array(rawTitles.length);
    const inFlight = new Map<string, Promise<TitleUniquenessReport>>();
    let cursor = 0;

    const worker = async (): Promise<void> => {
      while (cursor < rawTitles.length) {
        const idx = cursor;
        cursor += 1;
        const title = rawTitles[idx];
        const normKey = normalizeBookTitle(title) || `__empty_${idx}`;
        let promise = inFlight.get(normKey);
        if (!promise) {
          promise = this.checkTitleUniqueness(title, forceRefresh);
          inFlight.set(normKey, promise);
        }
        const report = await promise;
        results[idx] = { ...report, title };
      }
    };

    const workers = Math.min(BATCH_CONCURRENCY, Math.max(1, rawTitles.length));
    await Promise.all(Array.from({ length: workers }, () => worker()));
    return results;
  }
}
