// 章节标题：统一格式「第N章：正文标题」，序号以章节号为准（平台要求标题序号与正文对应）。

export const PLACEHOLDER_CHAPTER_TITLE = '新章节待拟标题';

// 「节/回」后面必须是分隔符或结尾，否则「第一回合」「第三节课」这类正文标题会被当成序号吃掉
const NUMBER_PREFIX = /^第\s*[\d零〇一二两三四五六七八九十百千]+\s*(?:章|[节回](?=\s*[:：、.\s]|$))\s*[:：、.\s]*/;

const STRIP_TITLE_PUNCT_RE =
  /[？?！!。、；;：:""''‘’“”「」『』《》【】（）()—\-–…·~`*_#@$￥%^&+=|\\/<>]/g;

const ILLEGAL_TITLE_CHAR_RE =
  /[？?！!，,。、；;：:""''‘’“”「」『』《》【】（）()—\-–…·~`*_#@$￥%^&+=|\\/<>a-zA-Z]/;

const COLLOQUIAL_RHETORICAL_RE =
  /(?:(?:了吗|了没|吗|怎么了|行不行|敢不敢|怎么样|对不对)$|(?:招谁了|凭什么|算老几|干嘛|咋办))/;

const TRIVIAL_OR_CLICHE_TITLE_RE =
  /(?:重新认识规矩|刷新上限|惊动幕后大佬|战力上限瞬间拉满|再难抬头|风云起|破合围|包圈铁边|拿颗油珠|垫桌脚的)/;

const EMPTY_WATER_TITLE_RE = /^(?:开始|觉醒|过关|惊变|迎战)$/;

/** 去掉「第N章：」前缀后的原始正文标题 */
export function chapterTitleBody(title: string): string {
  return title.trim().replace(NUMBER_PREFIX, '').trim();
}

/** 去掉「第N章：」前缀后，剥离违规标点符号、特殊字符与多余空白 */
export function sanitizeChapterTitleBody(rawTitle: string): string {
  return chapterTitleBody(rawTitle)
    .replace(STRIP_TITLE_PUNCT_RE, '')
    .replace(/^[，,]+|[，,]+$/g, '')
    .replace(/\s+/g, '')
    .trim();
}

/** 按章节号重写序号前缀并清洗首尾/内嵌违规问号、感叹号、引号等符号 */
export function formatChapterTitle(chapterNo: number, rawTitle: string): string {
  return `第${chapterNo}章：${sanitizeChapterTitleBody(rawTitle) || PLACEHOLDER_CHAPTER_TITLE}`;
}

/** 还没定标题的章（空白章或只有序号） */
export function isPlaceholderChapterTitle(title: string): boolean {
  const body = chapterTitleBody(title);
  return body.length === 0 || body.includes('待拟标题');
}

/** 诊断章节标题合规性与质感，返回违规原因数组（空数组代表 100% 合法有质量） */
export function diagnoseChapterTitle(title: string): string[] {
  if (isPlaceholderChapterTitle(title)) {
    return ['章节标题尚未正式拟定'];
  }
  const body = chapterTitleBody(title);
  const cleanBody = sanitizeChapterTitleBody(title);
  const issues: string[] = [];

  if (ILLEGAL_TITLE_CHAR_RE.test(body)) {
    issues.push('章节标题含违规标点或特殊符号，请使用纯汉字');
  }
  const effectiveLen = body.replace(/\s+/g, '').length;
  if (effectiveLen < 2 || effectiveLen > 12) {
    issues.push('章节标题字数不合规（建议 4–10 个纯汉字，不超过 12 字）');
  }
  if (COLLOQUIAL_RHETORICAL_RE.test(cleanBody)) {
    issues.push('章节标题偏口水反问，缺乏网文张力与质感');
  }
  if (
    TRIVIAL_OR_CLICHE_TITLE_RE.test(body) ||
    TRIVIAL_OR_CLICHE_TITLE_RE.test(cleanBody) ||
    EMPTY_WATER_TITLE_RE.test(cleanBody)
  ) {
    issues.push('章节标题流于套路或琐碎，请提炼本章核心冲突与悬念');
  }
  return issues;
}

/** 和书里别的章撞了标题：多半是整书蓝图里轮着用的套路细纲，开写前要重新规划。都叫「待拟标题」的不算，里面可能有作者先写的细纲 */
export function isDuplicateChapterTitle(
  chapter: { readonly id: string; readonly title: string },
  chapters: readonly { readonly id: string; readonly title: string }[],
): boolean {
  const body = chapterTitleBody(chapter.title);
  return !isPlaceholderChapterTitle(chapter.title) && chapters.some((other) => other.id !== chapter.id && chapterTitleBody(other.title) === body);
}

/** 给 AI 拟章节标题时的规则（番茄/起点爆款硬合规与高质感短题规范） */
export const CHAPTER_TITLE_RULES =
  '章节标题规则（严格按番茄/起点高点击章名硬合规与高质感规范）：正文标题（不含「第N章」）必须为 4–10 字纯汉字（绝不超过 12 字，确保手机目录单行醒目），' +
  '严禁任何标点符号、特殊符号、英文或数字混排（严禁 ？?！!，,。、；;：:""\'\'《》【】（）()—…·~）；' +
  '对标头部爆款连载，一章只凝练 1 个最具张力的核心事件、筹码对峙、底牌破限或悬念意象，必须与本章正文内容对应，留悬念绝不剧透结局；' +
  '【四大硬禁忌】① 严禁口水反问与段子（如“半夜凿船带钱了吗”“拦江设卡有官印吗”“捡几块烂木头招谁了”，禁用“了吗/了没/招谁了/凭什么/怎么了”）；' +
  '② 严禁儿戏化、手工琐事化、降格调的碎片短语（如“给龟壳包圈铁边”“拿颗油珠接你一掌”“垫桌脚的镇纸”）；' +
  '③ 严禁写“前半句做A，后半句破B”的逗号对仗章回体长题（如“夜闯废院夺旧印，一策反制破合围”）；' +
  '④ 严禁空洞水词与套路模板（如“开始/觉醒/过关/惊变/迎战/风云起/破合围/刷新上限/重新认识规矩”）；' +
  '严禁连续两章撞句式，请在「核心事件/地标悬念」「筹码压迫/对峙」「底牌破限/杀伐高燃」「人物/势力暗流」四类纯汉字短题间轮换。';

/** 根据近 3 章标题检测“逗号对仗/超长/含标点/口水反问”传染趋势，给出强制纠偏指令 */
export function buildTitleVarietyHint(recentTitles: readonly string[]): string {
  const bodies = recentTitles
    .slice(-3)
    .map(chapterTitleBody)
    .filter((b) => b.length > 0 && !b.includes('待拟标题'));
  if (bodies.length === 0) return '';
  const longOrCoupletCount = bodies.filter((b) => b.length > 12 || /[，,]/.test(b)).length;
  if (longOrCoupletCount >= 2) {
    return `【标题防传染硬要求】近几章标题（${bodies.join(' / ')}）偏长或连续使用了逗号对仗！本章标题严禁再出现逗号或任何标点，必须压在 4–9 字以内的纯汉字，换用核心事件、筹码对峙或高燃悬念意象。`;
  }
  const hasPunctOrColloquial = bodies.some(
    (b) => ILLEGAL_TITLE_CHAR_RE.test(b) || COLLOQUIAL_RHETORICAL_RE.test(sanitizeChapterTitleBody(b)),
  );
  if (hasPunctOrColloquial) {
    return `【标题纠偏硬要求】近几章标题（${bodies.join(' / ')}）出现了违规标点或口水反问！本章标题必须为 4–10 个纯汉字高质感短题，严禁任何标点符号与口水问句，紧扣本章核心冲突与悬念。`;
  }
  return `近几章标题为「${bodies.join(' / ')}」，本章请换一种完全不同的 4–10 字纯汉字高质感短题，严禁模仿前章句式或带入任何标点。`;
}
