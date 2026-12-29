// 离线伪目录清洗：融书前剥离离线样本目录，避免把伪章节当作真实索引。

import { isOfflineSampleCatalog } from '../../../shared/directoryDigest';
import type { DeconstructedBook } from '../../../shared/types';

/** 离线伪目录不能当作真实章节索引参与融书，剥离后按缺目录处理。 */
export function stripOfflineCatalog(book: DeconstructedBook): DeconstructedBook {
  if (!isOfflineSampleCatalog(book.sourceChapters)) {
    return book;
  }
  const { sourceChapters: _chapters, sourceVolumes: _volumes, sourceChapterCount: _count, ...rest } = book;
  return rest;
}
