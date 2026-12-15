import { DEFAULT_FANQIE_SEARCH_URL } from '../../shared/constants';
import type {
  TitleCheckSourceId,
  TitleConflictMatch,
  TitleSourceCheckDetail,
  TitleUniquenessReport,
  TitleUniquenessStatus,
} from '../../shared/types';

const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const DEFAULT_TIMEOUT_MS = 5500;
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const BATCH_CONCURRENCY = 2;
const SIMILARITY_WARNING_THRESHOLD = 75;

const ZONGHENG_SEARCH_URL =
  'https://search.zongheng.com/search/book?keyword={query}&pageNo=1&pageNum=8';
const BAIKE_LEMMA_URL =
  'https://baike.baidu.com/api/openapi/BaikeLemmaCardApi?scope=103&format=json&appid=379020&bk_key={query}&bk_length=120';
const BAIDU_SUGREC_URL = 'https://www.baidu.com/sugrec?prod=pc&wd={query}';

const BAIKE_WORK_PATTERN =
  /小说|连载|创作|作品|起点|晋江|番茄|纵横|七猫|飞卢|漫画|动漫|剧|作者|网文|文学|出版|玄幻|都市|言情|悬疑|科幻|历史|仙侠|奇幻/;
const WEB_ENTITY_SUFFIX_PATTERN =
  /^(百度百科|百科|动漫|动画|电视剧|网剧|演员表|漫画|有声书|广播剧|作者|主角|女主|男主|大结局|结局|书评|豆瓣|起点|晋江|番茄|七猫|纵横|人物关系|境界划分|第\d+章)/;

export interface LocalTitleEntry {
  readonly title: string;
  readonly category?: string;
  readonly author?: string;
  readonly label?: string;
}

export interface TitleCheckServiceOptions {
  readonly timeoutMs?: number;
  readonly getLocalTitles?: () => Promise<readonly LocalTitleEntry[]>;
  readonly getFanqieSearchTemplate?: () => Promise<string | undefined>;
}

interface RemoteSourceResult {
  readonly detail: TitleSourceCheckDetail;
  readonly matches: TitleConflictMatch[];
}

interface RemoteCacheEntry {
  readonly details: TitleSourceCheckDetail[];
  readonly matches: TitleConflictMatch[];
  readonly expiresAt: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stripHtmlTags(raw: string): string {
  return raw.replace(/<[^>]+>/g, '').trim();
}

export function normalizeBookTitle(raw: string): string {
  return stripHtmlTags(raw)
    .replace(/[《》【】\[\]()（）<>「」『』]/g, '')
    .replace(/[，。！？：；、,.!?:;“”‘’'"~—…·\-_+=|\\/]+/g, '')
    .replace(/\s+/g, '')
    .toLowerCase();
}

function stripTrailingParticles(norm: string): string {
  return norm.replace(/[了啊吧呢吗呀哦哇]+$/g, '');
}

export function isEffectiveExactTitleMatch(normA: string, normB: string): boolean {
  if (normA.length === 0 || normB.length === 0) {
    return false;
  }
  if (normA === normB) {
    return true;
  }
  const minLen = Math.min(normA.length, normB.length);
  if (minLen >= 6) {
    const baseA = stripTrailingParticles(normA);
    const baseB = stripTrailingParticles(normB);
    if (baseA.length >= 6 && baseA === baseB) {
      return true;
    }
  }
  return false;
}

function longestCommonSubstringLen(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0 || n === 0) {
    return 0;
  }
  const dp = new Uint16Array(n + 1);
  let best = 0;
  for (let i = 1; i <= m; i += 1) {
    for (let j = n; j >= 1; j -= 1) {
      if (a.charCodeAt(i - 1) === b.charCodeAt(j - 1)) {
        const val = dp[j - 1] + 1;
        dp[j] = val;
        if (val > best) {
          best = val;
        }
      } else {
        dp[j] = 0;
      }
    }
  }
  return best;
}

function bigramDice(a: string, b: string): number {
  if (a.length < 2 || b.length < 2) {
    return a === b ? 1 : 0;
  }
  const counts = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i += 1) {
    const bg = a.slice(i, i + 2);
    counts.set(bg, (counts.get(bg) ?? 0) + 1);
  }
  let overlap = 0;
  for (let i = 0; i < b.length - 1; i += 1) {
    const bg = b.slice(i, i + 2);
    const cur = counts.get(bg) ?? 0;
    if (cur > 0) {
      overlap += 1;
      counts.set(bg, cur - 1);
    }
  }
  return (2 * overlap) / (a.length - 1 + (b.length - 1));
}

export function computeTitleSimilarity(rawA: string, rawB: string): number {
  const normA = normalizeBookTitle(rawA);
  const normB = normalizeBookTitle(rawB);
  if (normA.length === 0 || normB.length === 0) {
    return 0;
  }
  if (normA === normB) {
    return 100;
  }
  if (isEffectiveExactTitleMatch(normA, normB)) {
    return 97;
  }
  const dice = bigramDice(normA, normB);
  const lcs = longestCommonSubstringLen(normA, normB);
  const lcsRatio = lcs / Math.max(normA.length, normB.length);
  const blended = dice * 0.65 + lcsRatio * 0.35;
  return Math.min(95, Math.max(0, Math.round(blended * 100)));
}

function evaluateCandidateHit(
  source: TitleCheckSourceId,
  sourceLabel: string,
  targetNorm: string,
  matchedTitleRaw: string,
  author?: string,
  category?: string,
): TitleConflictMatch | null {
  const matchedTitle = stripHtmlTags(matchedTitleRaw);
  const matchedNorm = normalizeBookTitle(matchedTitle);
  if (matchedNorm.length === 0) {
    return null;
  }
  const exact = isEffectiveExactTitleMatch(targetNorm, matchedNorm);
  const similarity = exact ? 100 : computeTitleSimilarity(targetNorm, matchedNorm);
  if (!exact && similarity < SIMILARITY_WARNING_THRESHOLD) {
    return null;
  }
  return {
    source,
    sourceLabel,
    matchedTitle,
    ...(author && author.trim().length > 0 ? { author: author.trim() } : {}),
    ...(category && category.trim().length > 0 ? { category: category.trim() } : {}),
    similarity,
    matchType: exact ? 'exact' : 'similar',
  };
}

export class TitleCheckService {
  private readonly timeoutMs: number;
  private readonly getLocalTitles: () => Promise<readonly LocalTitleEntry[]>;
  private readonly getFanqieSearchTemplate: () => Promise<string | undefined>;
  private readonly remoteCache = new Map<string, RemoteCacheEntry>();

  public constructor(options?: TitleCheckServiceOptions) {
    this.timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.getLocalTitles = options?.getLocalTitles ?? (async () => []);
    this.getFanqieSearchTemplate = options?.getFanqieSearchTemplate ?? (async () => undefined);
  }

  private async fetchJson(url: string): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, this.timeoutMs);
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': DEFAULT_USER_AGENT,
          Accept: 'application/json, text/plain, */*',
          'Accept-Language': 'zh-CN,zh;q=0.9',
        },
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const text = await response.text();
      return JSON.parse(text) as unknown;
    } finally {
      clearTimeout(timer);
    }
  }

  private async checkFanqie(cleanTitle: string, targetNorm: string): Promise<RemoteSourceResult> {
    const label = '番茄小说';
    try {
      const customTpl = await this.getFanqieSearchTemplate();
      const template =
        customTpl && customTpl.trim().length > 0 ? customTpl.trim() : DEFAULT_FANQIE_SEARCH_URL;
      const endpoint = template
        .replace(/\{query\}/g, encodeURIComponent(cleanTitle))
        .replace(/\{keyword\}/g, encodeURIComponent(cleanTitle))
        .replace(/\{offset\}/g, '0')
        .replace(/\{limit\}/g, '8');

      const payload = await this.fetchJson(endpoint);
      const data = isRecord(payload) && isRecord(payload.data) ? payload.data : null;
      const list = data && Array.isArray(data.ret_data) ? data.ret_data : [];
      const matches: TitleConflictMatch[] = [];
      const seen = new Set<string>();

      for (const rawItem of list) {
        if (!isRecord(rawItem)) {
          continue;
        }
        const item = isRecord(rawItem.book_info) ? rawItem.book_info : rawItem;
        const rawName =
          typeof item.title === 'string'
            ? item.title
            : typeof item.book_name === 'string'
              ? item.book_name
              : '';
        const author = typeof item.author === 'string' ? stripHtmlTags(item.author) : undefined;
        const category =
          typeof item.category === 'string' ? stripHtmlTags(item.category) : undefined;
        const hit = evaluateCandidateHit('fanqie', label, targetNorm, rawName, author, category);
        if (hit) {
          const dedupKey = `${hit.source}:${normalizeBookTitle(hit.matchedTitle)}`;
          if (!seen.has(dedupKey)) {
            seen.add(dedupKey);
            matches.push(hit);
          }
        }
      }

      return {
        detail: { source: 'fanqie', label, ok: true, hitCount: matches.length },
        matches,
      };
    } catch (err: unknown) {
      return {
        detail: {
          source: 'fanqie',
          label,
          ok: false,
          hitCount: 0,
          error: err instanceof Error ? err.message : '请求失败',
        },
        matches: [],
      };
    }
  }

  private async checkZongheng(cleanTitle: string, targetNorm: string): Promise<RemoteSourceResult> {
    const label = '纵横中文网';
    try {
      const endpoint = ZONGHENG_SEARCH_URL.replace(/\{query\}/g, encodeURIComponent(cleanTitle));
      const payload = await this.fetchJson(endpoint);
      const datas =
        isRecord(payload) && isRecord(payload.data) && isRecord(payload.data.datas)
          ? payload.data.datas
          : null;
      const list = datas && Array.isArray(datas.list) ? datas.list : [];
      const matches: TitleConflictMatch[] = [];
      const seen = new Set<string>();

      for (const item of list) {
        if (!isRecord(item)) {
          continue;
        }
        const rawName = typeof item.name === 'string' ? item.name : '';
        const author =
          typeof item.authorName === 'string' ? stripHtmlTags(item.authorName) : undefined;
        const category =
          typeof item.cateName === 'string' ? stripHtmlTags(item.cateName) : undefined;
        const hit = evaluateCandidateHit('zongheng', label, targetNorm, rawName, author, category);
        if (hit) {
          const dedupKey = `${hit.source}:${normalizeBookTitle(hit.matchedTitle)}`;
          if (!seen.has(dedupKey)) {
            seen.add(dedupKey);
            matches.push(hit);
          }
        }
      }

      return {
        detail: { source: 'zongheng', label, ok: true, hitCount: matches.length },
        matches,
      };
    } catch (err: unknown) {
      return {
        detail: {
          source: 'zongheng',
          label,
          ok: false,
          hitCount: 0,
          error: err instanceof Error ? err.message : '请求失败',
        },
        matches: [],
      };
    }
  }

  private async checkBaike(cleanTitle: string, targetNorm: string): Promise<RemoteSourceResult> {
    const label = '百度百科全网作品库';
    try {
      const endpoint = BAIKE_LEMMA_URL.replace(/\{query\}/g, encodeURIComponent(cleanTitle));
      const payload = await this.fetchJson(endpoint);
      const matches: TitleConflictMatch[] = [];

      if (isRecord(payload) && typeof payload.title === 'string' && payload.title.trim().length > 0) {
        const lemmaTitle = payload.title.trim();
        const lemmaDesc = typeof payload.desc === 'string' ? payload.desc.trim() : '';
        const lemmaAbstract = typeof payload.abstract === 'string' ? payload.abstract.trim() : '';
        const descBlob = `${lemmaDesc} ${lemmaAbstract}`;
        const lemmaNorm = normalizeBookTitle(lemmaTitle);

        if (
          isEffectiveExactTitleMatch(targetNorm, lemmaNorm) &&
          (BAIKE_WORK_PATTERN.test(descBlob) || lemmaNorm.length >= 4)
        ) {
          matches.push({
            source: 'baike',
            sourceLabel: label,
            matchedTitle: lemmaTitle,
            ...(lemmaDesc ? { category: lemmaDesc.slice(0, 32) } : {}),
            similarity: 100,
            matchType: 'exact',
          });
        }
      }

      return {
        detail: { source: 'baike', label, ok: true, hitCount: matches.length },
        matches,
      };
    } catch (err: unknown) {
      return {
        detail: {
          source: 'baike',
          label,
          ok: false,
          hitCount: 0,
          error: err instanceof Error ? err.message : '请求失败',
        },
        matches: [],
      };
    }
  }

  private async checkWebIndex(cleanTitle: string, targetNorm: string): Promise<RemoteSourceResult> {
    const label = '全网作品热词索引';
    try {
      const endpoint = BAIDU_SUGREC_URL.replace(/\{query\}/g, encodeURIComponent(cleanTitle));
      const payload = await this.fetchJson(endpoint);
      const list = isRecord(payload) && Array.isArray(payload.g) ? payload.g : [];
      const matches: TitleConflictMatch[] = [];

      for (const item of list) {
        if (!isRecord(item) || typeof item.q !== 'string') {
          continue;
        }
        const sugNorm = normalizeBookTitle(item.q);
        if (!sugNorm.startsWith(targetNorm) || sugNorm.length <= targetNorm.length) {
          continue;
        }
        const suffix = sugNorm.slice(targetNorm.length);
        // 仅采信带真实作品实体后缀（百科/动漫/电视剧/作者/大结局等）的命中，彻底杜绝合成词误报
        if (WEB_ENTITY_SUFFIX_PATTERN.test(suffix)) {
          matches.push({
            source: 'web-index',
            sourceLabel: label,
            matchedTitle: cleanTitle,
            category: `全网检索关联：${item.q.trim().slice(0, 28)}`,
            similarity: 100,
            matchType: 'exact',
          });
          break;
        }
      }

      return {
        detail: { source: 'web-index', label, ok: true, hitCount: matches.length },
        matches,
      };
    } catch (err: unknown) {
      return {
        detail: {
          source: 'web-index',
          label,
          ok: false,
          hitCount: 0,
          error: err instanceof Error ? err.message : '请求失败',
        },
        matches: [],
      };
    }
  }

  private async checkLocalLibrary(targetNorm: string): Promise<RemoteSourceResult> {
    const label = '本地拆书与作品库';
    try {
      const entries = await this.getLocalTitles();
      const matches: TitleConflictMatch[] = [];
      const seen = new Set<string>();

      for (const entry of entries) {
        const hit = evaluateCandidateHit(
          'local',
          entry.label ? `本地库（${entry.label}）` : label,
          targetNorm,
          entry.title,
          entry.author,
          entry.category,
        );
        if (hit) {
          const dedupKey = `local:${normalizeBookTitle(hit.matchedTitle)}`;
          if (!seen.has(dedupKey)) {
            seen.add(dedupKey);
            matches.push(hit);
          }
        }
      }

      return {
        detail: { source: 'local', label, ok: true, hitCount: matches.length },
        matches,
      };
    } catch (err: unknown) {
      return {
        detail: {
          source: 'local',
          label,
          ok: false,
          hitCount: 0,
          error: err instanceof Error ? err.message : '本地校验异常',
        },
        matches: [],
      };
    }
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
