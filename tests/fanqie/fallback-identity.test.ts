import { describe, expect, it } from 'vitest';
import { parseBookItems } from '../../src/main/services/fanqie/bookParser';
import { getSnapshotBooks } from '../../src/main/services/fanqie/snapshot';

const rawNoId = [{ book_name: '同名测试书', author: '作者', category: '玄幻' }];

describe('fallback identity (C4/C5)', () => {
  it('gives books without book_id different IDs across category/search labels (C4)', () => {
    const male = parseBookItems(rawNoId, 'male', 'hot', '男频分类·玄幻');
    const search = parseBookItems(rawNoId, 'male', 'hot', '公开搜书·穿书');
    expect(male[0].bookId).not.toBe(search[0].bookId);
    expect(male[0].bookId).toContain('玄幻');
    expect(search[0].bookId).toContain('穿书');
  });

  it('keeps a stable prefix-free fallback when no label is given (C4)', () => {
    const books = parseBookItems(rawNoId, 'female', 'new');
    expect(books[0].bookId).toBe('fq-live-female-new-1');
  });

  it('does not relabel fallback snapshot books as the requested rank (C5)', () => {
    const books = getSnapshotBooks('male', 'hot', 50, '');
    const exact = books.filter((b) => b.rankType === 'hot');
    const fallback = books.filter((b) => b.rankType !== 'hot');
    expect(exact.length).toBeGreaterThan(0);
    expect(fallback.length).toBeGreaterThan(0);
    for (const book of exact) {
      expect(book.sourceLabel).not.toContain('榜单回退');
    }
    for (const book of fallback) {
      expect(book.sourceLabel).toContain('榜单回退');
      expect(book.matchedSources?.[0]).toContain('榜单回退');
    }
  });
});
