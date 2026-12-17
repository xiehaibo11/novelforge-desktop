import type { TitleConflictMatch } from '../../../shared/types';
import { BAIDU_SUGREC_URL, BAIKE_LEMMA_URL, BAIKE_WORK_PATTERN, WEB_ENTITY_SUFFIX_PATTERN } from './constants';
import { isEffectiveExactTitleMatch, isRecord, normalizeBookTitle } from './normalize';
import { fetchJson } from './remoteSources';
import type { RemoteSourceResult, TitleCheckRuntime } from './types';

export async function checkBaike(runtime: TitleCheckRuntime, cleanTitle: string, targetNorm: string): Promise<RemoteSourceResult> {
  const label = '百度百科全网作品库';
  try {
    const endpoint = BAIKE_LEMMA_URL.replace(/\{query\}/g, encodeURIComponent(cleanTitle));
    const payload = await fetchJson(runtime, endpoint);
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

export async function checkWebIndex(runtime: TitleCheckRuntime, cleanTitle: string, targetNorm: string): Promise<RemoteSourceResult> {
  const label = '全网作品热词索引';
  try {
    const endpoint = BAIDU_SUGREC_URL.replace(/\{query\}/g, encodeURIComponent(cleanTitle));
    const payload = await fetchJson(runtime, endpoint);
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
