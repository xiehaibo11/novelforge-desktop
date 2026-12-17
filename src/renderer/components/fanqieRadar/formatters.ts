import type { FanqieBook, FanqieTrendStat } from '@shared/types';

export function formatFetchTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return parsed.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function getRankMedalClass(rank: number): string {
  if (rank === 1) {
    return 'bg-amber-500/20 text-amber-300 border-amber-400/50 shadow-sm shadow-amber-500/20';
  }
  if (rank === 2) {
    return 'bg-slate-300/15 text-slate-200 border-slate-300/40';
  }
  if (rank === 3) {
    return 'bg-orange-500/20 text-orange-300 border-orange-400/40';
  }
  return 'bg-panel text-slate-400 border-border';
}

export function formatBookLabel(title: string): string {
  const clean = title.replace(/^《|》$/g, '').trim();
  return `《${clean || title}》`;
}

export function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

export function formatBooksCsv(books: readonly FanqieBook[]): string {
  const header = [
    '排名',
    'bookId',
    '书名',
    '作者',
    '主分类',
    '标签',
    '评分',
    '在读/热度',
    '字数',
    '连载状态',
    '频道',
    '来源命中榜单',
    '简介',
  ];
  const rows = books.map((b) =>
    [
      String(b.rankPosition),
      b.bookId,
      b.title,
      b.author,
      b.category,
      b.tags.join('|'),
      b.score.toFixed(1),
      b.readCountText,
      b.wordCountText,
      b.status,
      b.channel,
      (b.matchedSources ?? (b.sourceLabel ? [b.sourceLabel] : [])).join(' ; '),
      b.abstract,
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return `\uFEFF${[header.join(','), ...rows].join('\n')}`;
}

export function formatBooksMarkdown(
  books: readonly FanqieBook[],
  categoryStats: readonly FanqieTrendStat[],
  tagStats: readonly FanqieTrendStat[],
  summaryTitle: string,
): string {
  const catLine =
    categoryStats.length > 0
      ? categoryStats.map((s) => `${s.name} (${s.count})`).join(' · ')
      : '无';
  const tagLine =
    tagStats.length > 0 ? tagStats.map((s) => `#${s.name}(${s.count})`).join(' ') : '无';
  const lines = books.map((b) => {
    const sources = b.matchedSources?.length ? b.matchedSources.join(' / ') : b.sourceLabel ?? b.source;
    return [
      `### #${b.rankPosition} ${formatBookLabel(b.title)}`,
      `- **作者**：${b.author} ｜ **分类**：${b.category} ｜ **评分**：${b.score.toFixed(1)} ｜ **热度**：${b.readCountText} ｜ **状态**：${b.status}`,
      `- **标签**：${b.tags.join('、')}`,
      `- **命中公开接口**：${sources}`,
      `- **简介**：${b.abstract}`,
    ].join('\n');
  });

  return [
    `# ${summaryTitle}`,
    '',
    `- **导出时间**：${new Date().toLocaleString('zh-CN')}`,
    `- **收录书目总数**：${books.length} 本（仅公开榜单与书目元数据）`,
    `- **热门题材分布**：${catLine}`,
    `- **高频标签趋势**：${tagLine}`,
    '',
    ...lines,
    '',
  ].join('\n');
}
