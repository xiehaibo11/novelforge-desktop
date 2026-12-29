// 参考书匹配：严格按用户勾选顺序取书，去重，并剥离离线伪目录。

import type { DeconstructedBook } from '../../../shared/types';
import { stripOfflineCatalog } from './offlineCatalog';

export function matchSourceBooksInOrder(
  allBooks: readonly DeconstructedBook[],
  sourceIds: readonly string[],
): DeconstructedBook[] {
  // 严格按用户勾选顺序匹配参考书，绝不混入未勾选的旧拆书或默认样本
  const byId = new Map<string, DeconstructedBook>();
  for (const item of allBooks) {
    byId.set(item.id, item);
    byId.set(item.bookId, item);
  }
  const seen = new Set<string>();
  const matched: DeconstructedBook[] = [];
  for (const id of sourceIds) {
    const found = byId.get(id);
    if (found && !seen.has(found.id)) {
      seen.add(found.id);
      matched.push(stripOfflineCatalog(found));
    }
  }
  return matched;
}
