import { openFactDoubts } from './factDoubts';
import type { ChapterGenerateResponse, ChapterItem } from './types';

type Gate = Pick<ChapterItem, 'incompleteReason' | 'reviewReason'>;

/** 只记录能说明问题的原因。网络错误可能带有接口详情，不写进书稿。 */
export function readGate(raw: Record<string, unknown>): Gate {
  const reason = (value: unknown): string | undefined =>
    typeof value === 'string' && value.trim() ? value.trim().slice(0, 300) : undefined;
  const incompleteReason = reason(raw.incompleteReason);
  const reviewReason = reason(raw.reviewReason);
  return {
    ...(incompleteReason ? { incompleteReason } : {}),
    ...(reviewReason ? { reviewReason } : {}),
  };
}

/** 查找实质段落原样重复。短对白、口头禅和刻意的短句回环不在此处自动判错。 */
function duplicateParagraph(text: string): string | undefined {
  const seen = new Map<string, number>();
  let number = 0;
  for (const line of text.split('\n')) {
    const key = line.replace(/\s+/g, '');
    if (!key) continue;
    number += 1;
    if (key.length < 50) continue;
    const first = seen.get(key);
    if (first) return `第 ${first}、${number} 段正文相同，请核对是否重复生成`;
    seen.set(key, number);
  }
  return undefined;
}

export function afterGeneration(
  before: ChapterItem, mode: 'expand' | 'continue', result: ChapterGenerateResponse, content: string,
): Gate {
  const incompleteReason = result.warning
    ? '本次写作中断，只保留了已写完的部分。请补全剧情并核对章末。'
    : mode === 'continue' ? before.incompleteReason : undefined;
  const issue = duplicateParagraph(content);
  const reviewReason = [
    result.factCheckFailed ? '前文核对失败，请核对人物、物件和收支' : '',
    issue,
    mode === 'continue' ? before.reviewReason : undefined,
  ].filter((s, i, all) => s && all.indexOf(s) === i).join('。').slice(0, 300);
  return { incompleteReason, reviewReason: reviewReason || undefined };
}

export function chapterHold(chapter: ChapterItem): string | null {
  if (chapter.incompleteReason) return chapter.incompleteReason;
  if (chapter.reviewReason) return chapter.reviewReason;
  const doubts = openFactDoubts(chapter);
  return doubts.length ? `还有 ${doubts.length} 处前后矛盾待核实` : null;
}

export function priorHold(chapters: readonly ChapterItem[], chapterNo: number): string | null {
  const prior = chapters.find((c) => c.chapterNo < chapterNo && c.publishStatus !== 'published' && chapterHold(c));
  return prior ? `请先核对第 ${prior.chapterNo} 章。${chapterHold(prior)}` : null;
}
