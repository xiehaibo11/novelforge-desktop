import type { TitleConflictMatch } from '../../../shared/types';
import { evaluateCandidateHit, normalizeBookTitle, stripHtmlTags } from './normalize';
import { detectSourceTitleLeak } from './sourceLeak';
import type { RemoteSourceResult, TitleCheckRuntime } from './types';

export async function checkLocalLibrary(runtime: TitleCheckRuntime, targetNorm: string): Promise<RemoteSourceResult> {
  const label = '本地拆书与作品库';
  try {
    const entries = await runtime.getLocalTitles();
    const matches: TitleConflictMatch[] = [];
    const seen = new Set<string>();

    for (const entry of entries) {
      let hit = evaluateCandidateHit(
        'local',
        entry.label ? `本地库（${entry.label}）` : label,
        targetNorm,
        entry.title,
        entry.author,
        entry.category,
      );
      if (!hit) {
        const leak = detectSourceTitleLeak(targetNorm, entry.title);
        if (leak) {
          hit = {
            source: 'local',
            sourceLabel: `防洗名拦截（含参考书核心词“${leak.leakedTerm}”）`,
            matchedTitle: stripHtmlTags(entry.title),
            ...(entry.author && entry.author.trim().length > 0
              ? { author: entry.author.trim() }
              : {}),
            ...(entry.category && entry.category.trim().length > 0
              ? { category: entry.category.trim() }
              : {}),
            similarity: leak.similarity,
            matchType: 'similar',
          };
        }
      }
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
