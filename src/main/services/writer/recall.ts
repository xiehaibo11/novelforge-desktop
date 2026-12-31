// 每一幕、每次核对都是新开的 AI，前面写过什么全靠递过去的资料。这里从旧章里翻出和眼下有关的，不花大模型调用。
import type { ChapterItem, ChapterSceneBeat } from '../../../shared/types';

/** 对白一句一行太碎，凑到这么长才算一段 */
const PASSAGE_CHARS = 160;
const PER_PART = 3;
/** 四十章的梗概约 5000 字，再长每一幕都要多等 */
const MAX_SUMMARY_CHARS = 5000;
const MAX_PASSAGE_CHARS = 5000;

/** 中文没有空格，按相邻两个字来比 */
function pairsOf(text: string): ReadonlySet<string> {
  const pairs = new Set<string>();
  for (const run of text.match(/[\u4e00-\u9fa5]+/g) ?? []) {
    for (let i = 0; i + 2 <= run.length; i += 1) pairs.add(run.slice(i, i + 2));
  }
  return pairs;
}

function toPassages(text: string): string[] {
  const passages: string[] = [];
  let open = '';
  for (const line of text.split('\n').map((l) => l.trim())) {
    open += line;
    if (open.length >= PASSAGE_CHARS) {
      passages.push(open);
      open = '';
    }
  }
  return open ? [...passages, open] : passages;
}

interface Ranked {
  readonly index: number;
  readonly score: number;
}

interface CachedCorpus {
  readonly key: string;
  readonly docs: readonly string[];
  readonly rank: (query: string) => Ranked[];
}

let cachedPassages: CachedCorpus | null = null;
let cachedSummaries: CachedCorpus | null = null;

function hashText(hash: number, text: string, step = 1): number {
  let h = hash;
  for (let i = 0; i < text.length; i += step) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return h;
}

/** 为旧章集合算轻量指纹：写同一章的四幕与核对共用同一份倒排索引，任何一章改动立刻失效 */
function corpusKey(chapters: readonly ChapterItem[], includeSummary: boolean): string {
  let h = 2166136261;
  for (const c of chapters) {
    h = hashText(h, `${c.id}:${c.chapterNo}:${c.content.length}:${c.updatedAt};`);
    h = hashText(h, c.content, Math.max(1, c.content.length >> 6));
    if (includeSummary && c.chapterSummary) {
      h = hashText(h, c.chapterSummary);
    }
  }
  return `${chapters.length}:${h >>> 0}`;
}

/** 把 docs 按和 query 的相关程度从高到低排队；共有的字对越多、越少见，分越高 */
function rankerFor(docs: readonly string[]): (query: string) => Ranked[] {
  const holders = new Map<string, number[]>();
  const sizes = docs.map((doc, index) => {
    const pairs = pairsOf(doc);
    for (const pair of pairs) {
      const list = holders.get(pair);
      if (list) list.push(index);
      else holders.set(pair, [index]);
    }
    return pairs.size;
  });
  return (query) => {
    const scores = docs.map(() => 0);
    for (const pair of pairsOf(query)) {
      const found = holders.get(pair) ?? [];
      const weight = Math.log((docs.length + 1) / found.length);
      for (const index of found) scores[index] += weight / Math.sqrt(sizes[index] + 20);
    }
    return scores.map((score, index) => ({ index, score })).sort((x, y) => y.score - x.score);
  };
}

/** 按排好的队往里装，装满为止，再恢复原来的先后 */
function fit(docs: readonly string[], ranked: readonly Ranked[], maxChars: number): string {
  let room = maxChars;
  return ranked
    .filter(({ index }) => (room -= docs[index].length) >= 0)
    .map(({ index }) => index)
    .sort((x, y) => x - y)
    .map((index) => docs[index])
    .join('\n');
}

/** docs 里和 query 最相关的几个 */
export function pickRelated<T>(items: readonly T[], textOf: (item: T) => string, query: string, count: number): T[] {
  return rankerFor(items.map(textOf))(query).slice(0, count).map(({ index }) => items[index]);
}

/** 从 chapters 里挑出和 query 有关的原文，按章排好；query 每一小段各自去找，免得只围着一件事转 */
export function recallPassages(chapters: readonly ChapterItem[], query: string, maxChars: number): string {
  const key = corpusKey(chapters, false);
  if (cachedPassages?.key !== key) {
    const docs = chapters.flatMap((c) => toPassages(c.content).map((text) => `〔第${c.chapterNo}章〕${text}`));
    cachedPassages = { key, docs, rank: rankerFor(docs) };
  }
  const { docs: passages, rank } = cachedPassages;
  const best = new Map<number, number>();
  for (const part of toPassages(query)) {
    for (const { index, score } of rank(part).slice(0, PER_PART)) {
      if (score > 0) best.set(index, Math.max(best.get(index) ?? 0, score));
    }
  }
  const ranked = [...best].map(([index, score]) => ({ index, score })).sort((x, y) => y.score - x.score);
  return fit(passages, ranked, maxChars);
}

/** 动笔前递给新来的 AI：前面每一章的梗概，和这一章会碰到的旧事原文；几百章的梗概放不下时只留最相关的 */
export function formatEarlierChapters(chapters: readonly ChapterItem[] | undefined, chapterNo: number, query: string): string {
  const prior = (chapters ?? []).filter((c) => c.chapterNo < chapterNo && c.content.trim());
  const summaryChapters = prior.filter((c) => c.chapterSummary);
  const sKey = corpusKey(summaryChapters, true);
  if (cachedSummaries?.key !== sKey) {
    const docs = summaryChapters.map((c) => `第${c.chapterNo}章：${c.chapterSummary}`);
    cachedSummaries = { key: sKey, docs, rank: rankerFor(docs) };
  }
  const digest = fit(cachedSummaries.docs, cachedSummaries.rank(query), MAX_SUMMARY_CHARS);
  const passages = recallPassages(prior, query, MAX_PASSAGE_CHARS);
  return [
    digest ? `【前面各章梗概】\n${digest}` : '',
    passages ? `【前面写过的相关原文 · 提到这些旧事时，人名、地点、日子、数目、输赢照这里写，别把句子搬进正文】\n${passages}` : '',
  ]
    .filter((block) => block.length > 0)
    .join('\n\n');
}

/** 这一章要写什么：人物卡、伏笔和旧章原文都按它来挑 */
export function describeFocus(chapter: ChapterItem, beats?: readonly ChapterSceneBeat[], previousSummary?: string): string {
  return [
    chapter.title,
    chapter.outlineHook,
    chapter.outlineConflict,
    chapter.outlinePayoff,
    ...(beats ?? []).map((b) => `${b.charactersPresent.join('、')}，${b.location}，${b.startState}${b.goal}${b.endState}`),
    previousSummary ?? '',
  ].join('\n');
}

/** 最近三章的正文，新的在前：细纲没点名、但最近一直在场的人也要带上卡片 */
export function recentText(chapters: readonly ChapterItem[] | undefined, chapterNo: number): string {
  return (chapters ?? []).filter((c) => c.chapterNo < chapterNo && c.content.trim()).slice(-3).reverse().map((c) => c.content).join('\n');
}
