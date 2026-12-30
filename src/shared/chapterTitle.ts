// 章节标题：统一格式「第N章：正文标题」，序号以章节号为准（平台要求标题序号与正文对应）。

export const PLACEHOLDER_CHAPTER_TITLE = '新章节待拟标题';

// 「节/回」后面必须是分隔符或结尾，否则「第一回合」「第三节课」这类正文标题会被当成序号吃掉
const NUMBER_PREFIX = /^第\s*[\d零〇一二两三四五六七八九十百千]+\s*(?:章|[节回](?=\s*[:：、.\s]|$))\s*[:：、.\s]*/;

/** 去掉「第N章：」前缀后的正文标题 */
export function chapterTitleBody(title: string): string {
  return title.trim().replace(NUMBER_PREFIX, '').trim();
}

/** 按章节号重写序号前缀；AI 给错序号（如第 4 章写成「第五章」）也会被纠正 */
export function formatChapterTitle(chapterNo: number, rawTitle: string): string {
  return `第${chapterNo}章：${chapterTitleBody(rawTitle) || PLACEHOLDER_CHAPTER_TITLE}`;
}

/** 还没定标题的章（空白章或只有序号） */
export function isPlaceholderChapterTitle(title: string): boolean {
  const body = chapterTitleBody(title);
  return body.length === 0 || body.includes('待拟标题');
}

/** 和书里别的章撞了标题：多半是整书蓝图里轮着用的套路细纲，开写前要重新规划。都叫「待拟标题」的不算，里面可能有作者先写的细纲 */
export function isDuplicateChapterTitle(
  chapter: { readonly id: string; readonly title: string },
  chapters: readonly { readonly id: string; readonly title: string }[],
): boolean {
  const body = chapterTitleBody(chapter.title);
  return !isPlaceholderChapterTitle(chapter.title) && chapters.some((other) => other.id !== chapter.id && chapterTitleBody(other.title) === body);
}

/** 给 AI 拟章节标题时的规则（平台要求 + 网文通行做法） */
export const CHAPTER_TITLE_RULES =
  '章节标题规则：正文标题（不含「第N章」）8–16 字，最多不超过 20 字；点出本章最抓人的看点或冲突，' +
  '内容必须和本章细纲写的事对得上（平台要求标题与正文对应），可以留悬念但不要把结局全剧透；' +
  '只用中文和常用标点，不用表情、英文、书名号以外的特殊符号；避免连续几章套同一个句式。';
