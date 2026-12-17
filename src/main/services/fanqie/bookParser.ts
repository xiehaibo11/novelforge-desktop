import type { FanqieBook, FanqieChannel, FanqieRankType } from '../../../shared/types';
import { decodeFanqiePuaText } from './puaDecode';
import { extractSideInfoBar } from './payloadExtract';
import {
  formatReadCount,
  formatWordCount,
  isRecord,
  isValidHttpUrl,
  pickNumber,
  pickPositiveNumber,
  pickString,
  stripInlineHtml,
} from './parseUtils';

export function parseTags(item: Record<string, unknown>): string[] {
  const rawTags =
    item.tags ??
    item.tag_list ??
    item.label_list ??
    item.category_v2 ??
    item.category_schema ??
    item.category;
  const collected: string[] = [];

  if (Array.isArray(rawTags)) {
    for (const entry of rawTags) {
      if (typeof entry === 'string') {
        const decoded = decodeFanqiePuaText(entry);
        if (decoded.length > 0) {
          collected.push(decoded);
        }
      } else if (isRecord(entry)) {
        const label = pickString(entry, ['name', 'tag_name', 'label', 'title']);
        const decoded = decodeFanqiePuaText(label);
        if (decoded.length > 0) {
          collected.push(decoded);
        }
      }
    }
  } else if (typeof rawTags === 'string' && rawTags.trim().length > 0) {
    const trimmed = rawTags.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          for (const entry of parsed) {
            if (isRecord(entry)) {
              const label = pickString(entry, ['name', 'tag_name', 'label']);
              const decoded = decodeFanqiePuaText(label);
              if (decoded.length > 0) {
                collected.push(decoded);
              }
            } else if (typeof entry === 'string') {
              const decoded = decodeFanqiePuaText(entry);
              if (decoded.length > 0) {
                collected.push(decoded);
              }
            }
          }
        }
      } catch {
        // fall through to delimiter split
      }
    }
    if (collected.length === 0) {
      for (const piece of trimmed.split(/[,，、|/\s]+/)) {
        const decoded = decodeFanqiePuaText(piece);
        if (decoded.length > 0) {
          collected.push(decoded);
        }
      }
    }
  }

  return Array.from(new Set(collected)).slice(0, 6);
}

export function parseBookItems(
  rawItems: unknown[],
  channel: FanqieChannel,
  rankType: FanqieRankType,
  sourceLabel?: string,
  rankOffset = 0,
): FanqieBook[] {
  const parsed: FanqieBook[] = [];
  for (const rawEntry of rawItems) {
    if (!isRecord(rawEntry)) {
      continue;
    }
    const item = isRecord(rawEntry.book_info)
      ? rawEntry.book_info
      : isRecord(rawEntry.book)
        ? rawEntry.book
        : rawEntry;

    const rawTitle = stripInlineHtml(
      pickString(item, ['book_name', 'bookName', 'title', 'name']),
    );
    const title = decodeFanqiePuaText(rawTitle);
    if (title.length === 0) {
      continue;
    }

    const sideInfo = extractSideInfoBar(item);
    // 无 book_id 时用榜单/分类/搜索标签作前缀，避免跨分类合并时不同书串 ID
    const idScope = sourceLabel
      ? sourceLabel.replace(/[^\p{L}\p{N}]+/gu, '-')
      : `${channel}-${rankType}`;
    const bookId =
      pickString(item, ['book_id', 'bookId', 'id']) ||
      `fq-live-${idScope}-${rankOffset + parsed.length + 1}`;
    const author =
      decodeFanqiePuaText(
        stripInlineHtml(pickString(item, ['author', 'author_name', 'writer_name'])),
      ) || '番茄签约作者';
    const rawCategory = decodeFanqiePuaText(
      pickString(item, ['category', 'sub_category', 'genre']) || sideInfo.category || '',
    );
    const categoryParts = rawCategory
      .split(/[,，、|/]+/)
      .map((part) => part.trim())
      .filter((part) => part.length > 0 && !/^\d+$/.test(part));
    const category = categoryParts[0] ?? '脑洞热榜';
    const abstract =
      decodeFanqiePuaText(
        stripInlineHtml(pickString(item, ['abstract', 'intro', 'description', 'summary'])),
      ) || '暂无公开简介，可导入首章正文进行深度拆书分析。';
    const parsedTags = parseTags(item);
    const mergedTags = Array.from(
      new Set([...parsedTags, ...categoryParts].filter((tag) => !/^\d+$/.test(tag))),
    ).slice(0, 6);
    const rawScore =
      pickNumber(item, ['score', 'rating', 'book_score']) ??
      (sideInfo.scoreText ? Number(sideInfo.scoreText) : null);
    const score =
      rawScore !== null && Number.isFinite(rawScore) && rawScore > 0
        ? Math.min(10, Math.max(1, Number(rawScore.toFixed(1))))
        : 9.1;
    const creationStatus = pickString(item, ['creation_status', 'status']) || sideInfo.status || '';
    const status: '连载中' | '已完结' =
      rankType === 'complete' ||
      creationStatus === '0' ||
      creationStatus.includes('完结')
        ? '已完结'
        : '连载中';
    const hotValue = pickPositiveNumber(item, ['hot', 'hot_value']);
    const addBookshelfCount = pickPositiveNumber(item, ['add_bookshelf_count']);
    const readCountText = formatReadCount(
      decodeFanqiePuaText(
        pickString(item, ['read_count_text', 'sub_info']) || sideInfo.readCountText || '',
      ),
      pickPositiveNumber(item, ['read_count', 'toutiao_click_rate', 'read_cnt']) ??
        addBookshelfCount,
      hotValue,
    );
    const wordCountText = formatWordCount(
      decodeFanqiePuaText(pickString(item, ['word_count_text'])),
      pickPositiveNumber(item, ['word_number', 'word_count']),
      status,
    );

    const sampleRaw = pickString(item, ['sample_text', 'first_chapter_preview']);
    const sampleText = sampleRaw.length > 0 ? decodeFanqiePuaText(sampleRaw) : undefined;
    const coverUrlRaw = pickString(item, ['thumb_url', 'cover_url', 'book_cover']);
    const coverUrl = isValidHttpUrl(coverUrlRaw) ? coverUrlRaw : undefined;
    const rankPosition = rankOffset + parsed.length + 1;

    parsed.push({
      bookId,
      title,
      author,
      category,
      tags:
        mergedTags.length > 0
          ? mergedTags
          : [category, channel === 'female' ? '女频热门' : '男频热门'],
      abstract,
      score,
      readCountText,
      wordCountText,
      status,
      rankPosition,
      channel,
      rankType,
      source: 'live-api',
      ...(sampleText !== undefined ? { sampleText } : {}),
      ...(coverUrl !== undefined ? { coverUrl } : {}),
      ...(sourceLabel ? { sourceLabel, matchedSources: [`${sourceLabel} #${rankPosition}`] } : {}),
      ...(addBookshelfCount !== null ? { addBookshelfCount } : {}),
      ...(hotValue !== null ? { hotValue } : {}),
    });
  }
  return parsed;
}
