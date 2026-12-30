import type { DeconstructedBook } from '../../../shared/types';

const CHAPTER_NO = /^第[\d零一二三四五六七八九十百千]+[章节回]\s*[:：]?\s*/;
const MIN_SHARED = 4;

function longestShared(part: string, text: string): string {
  for (let len = part.length; len >= 3; len -= 1) {
    for (let i = 0; i + len <= part.length; i += 1) {
      const piece = part.slice(i, i + len);
      if (text.includes(piece)) return piece;
    }
  }
  return '';
}

/** 新书里照搬参考书目录的说法：三字以上的章名整段出现，或与章名连续四字以上相同 */
export function findLeakedSourceTerms(
  text: string,
  sources: readonly Pick<DeconstructedBook, 'sourceChapters'>[],
): string[] {
  const found = new Set<string>();
  for (const chapter of sources.flatMap((s) => s.sourceChapters ?? [])) {
    for (const part of chapter.title.replace(CHAPTER_NO, '').split(/[^\u4e00-\u9fa5]+/)) {
      const hit = longestShared(part, text);
      if (hit.length >= MIN_SHARED || (hit.length === 3 && hit === part)) found.add(hit);
    }
  }
  const terms = [...found];
  return terms.filter((term) => !terms.some((other) => other !== term && other.includes(term)));
}

export function buildLeakFixNote(terms: readonly string[]): string {
  return [
    `你刚才写的蓝图照搬了参考书目录里的说法：${terms.join('、')}。`,
    '请重写整份 JSON：这些名字全部换成你自己起的，对应的场面也要换道具、换规则、换破局办法，不能只换名字；事件先后不要和参考书目录一致。字段和条数不变，只返回 JSON。',
  ].join('\n');
}
