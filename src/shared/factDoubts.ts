// 核对前文时拿不准、要作者自己定的地方。原句一改，提醒就自动消失，不用另外记「处理过没有」。
import type { ChapterItem, FactDoubt } from './types';

export function parseFactDoubts(raw: unknown): FactDoubt[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 12).flatMap((item: unknown) => {
    if (typeof item !== 'object' || item === null) return [];
    const { quote, why } = item as Record<string, unknown>;
    return typeof quote === 'string' && quote && typeof why === 'string' ? [{ quote, why }] : [];
  });
}

/** 正文里还留着原句的那些 */
export function openFactDoubts(chapter: Pick<ChapterItem, 'content' | 'factDoubts'>): FactDoubt[] {
  return (chapter.factDoubts ?? []).filter((d) => chapter.content.includes(d.quote));
}

/** 续写时前半章的提醒还算数，整章重写就换成这次查出来的 */
export function factDoubtsAfterWriting(mode: 'expand' | 'continue', before: ChapterItem, found: readonly FactDoubt[] = []): FactDoubt[] {
  return [...(mode === 'continue' ? openFactDoubts(before) : []), ...found];
}
