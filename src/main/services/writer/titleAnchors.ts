export const LOCATION_SUFFIX_RE =
  /([\u4e00-\u9fa5]{1,4}(?:废丹房|丹房|药房|柴房|书房|病房|机房|藏经阁|演武场|试炼场|广场|执法堂|戒律堂|议事堂|大殿|主殿|偏殿|宫殿|酒楼|茶楼|青楼|当铺|药铺|杂货铺|黑市|坊市|集市|暗巷|长街|后院|小院|书院|宗门|山谷|密林|洞窟|山洞|密室|研究室|实验室|会议室|办公室|客厅|天台|车站|码头|古墓|禁区|遗址|考场|擂台|房|阁|堂|殿|谷|峰|院|铺|楼|窟|室|厅|站|城|村))/g;

export const TITLE_STOPWORDS = new Set([
  '开局', '震惊', '全球', '全场', '瞬间', '直接', '居然', '竟然', '开始', '所有',
  '彻底', '一眼', '看穿', '随手', '当场', '连夜', '不住', '回头', '跪求', '镇压',
  '三处', '致命', '第一', '第二', '第三', '这个', '那个', '我们', '他们', '自己',
  '什么', '怎么', '为什么', '没有', '不是', '已经', '现在', '这里', '那里',
]);

export const GENERIC_PLACEHOLDER_NAMES = new Set([
  '主角',
  '反派',
  '对手',
  '首卷核心对手',
  '核心对手',
  '神秘人',
  '路人',
  '旁观者',
  '男主',
  '女主',
]);

export function isPlaceholderCharacterName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length === 0 || GENERIC_PLACEHOLDER_NAMES.has(trimmed);
}

export interface TitleAnchorExtraction {
  readonly primaryLocation: string;
  readonly locations: readonly string[];
  readonly keywords: readonly string[];
}

export function extractTitleLocationAndKeywords(
  title: string,
  hook: string,
): TitleAnchorExtraction {
  const strippedTitle = title.replace(/^第[\d一二三四五六七八九十百千]+章[：:\s]*/u, '').trim();
  const locations: string[] = [];
  const collectLocations = (source: string): void => {
    const matches = source.match(LOCATION_SUFFIX_RE) ?? [];
    for (const raw of matches) {
      const m = raw.trim();
      if (m.length >= 2 && !locations.includes(m)) {
        locations.push(m);
      }
    }
  };
  collectLocations(strippedTitle);
  collectLocations(hook);

  const keywords: string[] = [...locations];
  const segments = strippedTitle
    .split(/[，,。！？!?\s、：:“”"《》【】()（）—…]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  for (const seg of segments) {
    // 抓取标题中的核心名词短语（如“废丹房杂役”“镇宗剑诀”“极品灵液”“聚气丹”）
    const nounMatches =
      seg.match(
        /[\u4e00-\u9fa5]{2,4}(?:丹房|剑诀|心法|功法|灵液|灵根|丹药|药液|法宝|阵法|玉简|密信|密卷|系统|面板|杂役|执事|长老|老祖|掌门|宗主|师兄|师姐|秘境|副本|规则|协议|源码|漏洞|契约)/g,
      ) ?? [];
    for (const n of nounMatches) {
      if (!keywords.includes(n) && !TITLE_STOPWORDS.has(n)) {
        keywords.push(n);
      }
    }
    if (seg.length >= 2 && seg.length <= 5 && !TITLE_STOPWORDS.has(seg) && !keywords.includes(seg)) {
      keywords.push(seg);
    }
  }

  return {
    primaryLocation: locations[0] || '',
    locations: locations.slice(0, 4),
    keywords: keywords.slice(0, 8),
  };
}
