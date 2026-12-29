// 番茄公开目录回填：缺章节目录的拆书记录拉取一次公开目录，返回补全后的副本（失败返回 null）。

import { buildFullBookDirectoryDigest, isRealDirectorySource } from '../../../shared/directoryDigest';
import type { FanqieBookDirectoryResponse, SourceChapterRef } from '../../../shared/types';

export interface DirectoryFetcher {
  fetchBookDirectory(rawBookId: string, forceRefresh?: boolean): Promise<FanqieBookDirectoryResponse>;
}

/** 拆书请求的书（FanqieBook 片段）与拆书记录（DeconstructedBook）共用的目录回填入参形状。 */
export interface EnrichableBook {
  readonly bookId: string;
  readonly title: string;
  readonly sampleText?: string;
  readonly sourceChapters?: readonly SourceChapterRef[];
}

export interface EnrichFromDirectoryOptions {
  /** 拆书入口需要用目录摘要替换 sampleText；融书入口不替换。 */
  readonly withDigest: boolean;
}

function isCatalogMissingOnFanqie(book: EnrichableBook): boolean {
  return (
    (!book.sourceChapters || book.sourceChapters.length === 0) &&
    (/^\d{5,}$/.test(book.bookId.trim()) || book.bookId.startsWith('fq-snap-'))
  );
}

/** 目录拉取或解析的任何失败都不阻塞主流程，此时返回 null 由调用方沿用原记录。 */
export async function enrichBookFromDirectory<T extends EnrichableBook>(
  fanqie: DirectoryFetcher,
  book: T,
  options: EnrichFromDirectoryOptions,
): Promise<T | null> {
  if (!isCatalogMissingOnFanqie(book)) {
    return null;
  }
  try {
    const dir = await fanqie.fetchBookDirectory(book.bookId, false);
    if (dir.chapters.length === 0 || !isRealDirectorySource(dir.source)) {
      return null;
    }
    const sampleTextPatch = options.withDigest
      ? {
          sampleText:
            buildFullBookDirectoryDigest({
              book: { title: book.title, sampleText: book.sampleText },
              directory: dir,
            }) || book.sampleText,
        }
      : {};
    return {
      ...book,
      ...sampleTextPatch,
      sourceChapterCount: dir.totalChapters,
      sourceVolumes: [...dir.volumes],
      sourceChapters: dir.chapters.slice(0, 2000).map((ch) => ({
        order: ch.order,
        title: ch.title,
        volumeName: ch.volumeName,
      })),
    };
  } catch {
    return null;
  }
}
