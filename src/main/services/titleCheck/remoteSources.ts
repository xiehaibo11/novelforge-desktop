import { DEFAULT_FANQIE_SEARCH_URL } from '../../../shared/constants';
import type { TitleConflictMatch } from '../../../shared/types';
import { hostFetch } from '../httpFetch';
import { DEFAULT_USER_AGENT, ZONGHENG_SEARCH_URL } from './constants';
import { evaluateCandidateHit, isRecord, normalizeBookTitle, stripHtmlTags } from './normalize';
import type { RemoteSourceResult, TitleCheckRuntime } from './types';

export async function fetchJson(runtime: TitleCheckRuntime, url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, runtime.timeoutMs);
  try {
    const response = await hostFetch(url, {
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

export async function checkFanqie(runtime: TitleCheckRuntime, cleanTitle: string, targetNorm: string): Promise<RemoteSourceResult> {
  const label = '番茄小说';
  try {
    const customTpl = await runtime.getFanqieSearchTemplate();
    const template =
      customTpl && customTpl.trim().length > 0 ? customTpl.trim() : DEFAULT_FANQIE_SEARCH_URL;
    const endpoint = template
      .replace(/\{query\}/g, encodeURIComponent(cleanTitle))
      .replace(/\{keyword\}/g, encodeURIComponent(cleanTitle))
      .replace(/\{offset\}/g, '0')
      .replace(/\{limit\}/g, '8');

    const payload = await fetchJson(runtime, endpoint);
    const data = isRecord(payload) && isRecord(payload.data) ? payload.data : null;
    if (!isRecord(payload) || (payload.code !== undefined && Number(payload.code) !== 0) ||
        !data || !Array.isArray(data.ret_data)) {
      throw new Error('番茄未返回有效的书名检索结果');
    }
    const list = data.ret_data;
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

export async function checkZongheng(runtime: TitleCheckRuntime, cleanTitle: string, targetNorm: string): Promise<RemoteSourceResult> {
  const label = '纵横中文网';
  try {
    const endpoint = ZONGHENG_SEARCH_URL.replace(/\{query\}/g, encodeURIComponent(cleanTitle));
    const payload = await fetchJson(runtime, endpoint);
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
