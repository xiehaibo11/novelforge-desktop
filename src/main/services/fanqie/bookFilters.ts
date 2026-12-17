import type { FanqieBook, FanqieTrendStat } from '../../../shared/types';

export function filterByKeyword(books: FanqieBook[], keyword: string): FanqieBook[] {
  const query = keyword.trim().toLowerCase();
  if (query.length === 0) {
    return books.map((book) => ({ ...book }));
  }
  const tokens = query.split(/\s+/).filter((token) => token.length > 0);
  const matched = books.filter((book) => {
    const haystack = [
      book.title,
      book.author,
      book.category,
      book.abstract,
      book.tags.join(' '),
    ]
      .join(' ')
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
  return matched.map((book, idx) => ({ ...book, rankPosition: idx + 1 }));
}

export function computeTrendStats(books: readonly FanqieBook[]): {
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

  const toSorted = (source: Map<string, number>, maxItems: number): FanqieTrendStat[] =>
    Array.from(source.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'))
      .slice(0, maxItems);

  return {
    categoryStats: toSorted(catMap, 12),
    tagStats: toSorted(tagMap, 16),
  };
}
