import type { FanqieBook, FanqieTrendStat } from '@shared/types';
import type { MarketInsightSummary } from './types';

export function computeLocalTrendStats(books: readonly FanqieBook[]): {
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
  const sortTop = (map: Map<string, number>, max: number): FanqieTrendStat[] =>
    Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'))
      .slice(0, max);
  return {
    categoryStats: sortTop(catMap, 12),
    tagStats: sortTop(tagMap, 16),
  };
}

const TITLE_FORMULA_DETECTORS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: '开局/觉醒流', regex: /开局|觉醒|绑定/ },
  { label: '穿书/穿越/重生', regex: /穿书|穿成|穿越|重生|快穿/ },
  { label: '系统/面板流', regex: /系统|面板|加点|词条/ },
  { label: '反差句式（让你/谁懂/我靠）', regex: /让你|我靠|我在|什么|反手/ },
  { label: '年代/七零八零', regex: /年代|七零|八零|九零|59|60/ },
  { label: '诡异/游戏/末世', regex: /诡异|恐怖|怪谈|游戏|末世|废土/ },
  { label: '反派/大佬/魔尊', regex: /反派|大佬|魔尊|霸总|暴君/ },
];

export function buildMarketInsights(books: readonly FanqieBook[]): MarketInsightSummary | null {
  if (books.length === 0) return null;
  const totalScore = books.reduce((sum, b) => sum + b.score, 0);
  const highScoreCount = books.filter((b) => b.score >= 9.3).length;
  const ongoingCount = books.filter((b) => b.status === '连载中').length;
  const topPatterns = TITLE_FORMULA_DETECTORS.map((d) => {
    const matched = books.filter((b) => d.regex.test(b.title));
    return {
      label: d.label,
      count: matched.length,
      sampleTitle: matched[0]?.title ?? '',
    };
  })
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    avgScore: Number((totalScore / books.length).toFixed(2)),
    highScoreCount,
    ongoingPct: Math.round((ongoingCount / books.length) * 100),
    topPatterns,
  };
}
