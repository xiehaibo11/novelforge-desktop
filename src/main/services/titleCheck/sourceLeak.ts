import { computeTitleSimilarity, longestCommonSubstringLen, normalizeBookTitle, stripHtmlTags } from './normalize';

const GENERIC_GENRE_WORDS = new Set<string>([
  '玄幻', '仙侠', '修仙', '都市', '悬疑', '灵异', '恐怖', '诡异', '怪谈', '规则',
  '科幻', '末世', '废土', '历史', '古代', '种田', '基建', '言情', '现言', '古言',
  '甜宠', '豪门', '总裁', '穿越', '重生', '穿书', '快穿', '无限', '无限流', '游戏',
  '网游', '副本', '玩家', '系统', '面板', '词条', '升级', '无敌', '逆袭', '打脸',
  '商战', '神豪', '暴富', '致富', '职场', '高武', '异能', '御兽', '神医', '鉴宝',
  '修真', '武道', '宗门', '长生', '剑道', '炼丹', '阵法', '神通', '灵气', '法则',
  '成神', '封神', '香火', '迪化', '反派', '幕后', '群像', '智斗', '搞笑', '日常',
  '治愈', '暗黑', '热血', '权谋', '争霸', '开局', '全球', '全民', '全服', '异界',
  '万界', '诸天', '世界', '人间', '九州', '时代', '天下', '禁区', '秘境', '神明',
  '大佬', '女配', '炮灰', '大女主', '先婚后爱', '离婚', '读心', '囤货', '庇护所',
  '程序员', '代码', '源码', '热更新', '热更', '挖矿', '盗墓', '探墓', '大学', '毕业',
  '村子', '村庄', '现实', '双界', '传奇', '主宰', '纪元', '神格', '凡人', '大道',
]);

/**
 * 判断候选书名是否复用了已知参考书（拆书库/本地工程）的专属书名词或 >=5 字连续重叠片段，
 * 避免如《永夜禁区：我在惊鸿里反向收割法则》因整体较长逃过整句相似度检查而被误标「全网唯一」。
 */
export function detectSourceTitleLeak(
  candidateTitleRaw: string,
  sourceTitleRaw: string,
): { readonly leakedTerm: string; readonly similarity: number } | null {
  const targetNorm = normalizeBookTitle(candidateTitleRaw);
  const strippedSource = stripHtmlTags(sourceTitleRaw)
    .replace(/[《》【】\[\]()（）<>「」『』]/g, '')
    .replace(/第[一二三四五六七八九十\d]+[季部卷章]/g, '')
    .trim();
  const sourceNorm = normalizeBookTitle(strippedSource);
  if (targetNorm.length < 2 || sourceNorm.length < 2) {
    return null;
  }

  // 1. 源书本身为 2–8 字专属短名（如《惊鸿》《长生万古》《十日终焉》），新书名直接包含即判高危复用
  if (
    sourceNorm.length <= 8 &&
    !GENERIC_GENRE_WORDS.has(sourceNorm) &&
    targetNorm.includes(sourceNorm)
  ) {
    return {
      leakedTerm: strippedSource,
      similarity: Math.max(82, computeTitleSimilarity(targetNorm, sourceNorm)),
    };
  }

  // 2. 源书冒号前缀/独立短分句（如《骇夜：我在恐怖游戏里暴富》里的“骇夜”）
  const clauses = strippedSource
    .split(/[：:，,。！？!?\s·—\-_/|]+/)
    .map((c) => normalizeBookTitle(c))
    .filter((c) => c.length >= 2);
  for (const clause of clauses) {
    if (
      clause.length >= 2 &&
      clause.length <= 6 &&
      !GENERIC_GENRE_WORDS.has(clause) &&
      targetNorm.includes(clause)
    ) {
      return {
        leakedTerm: clause,
        similarity: Math.max(78, computeTitleSimilarity(targetNorm, sourceNorm)),
      };
    }
  }

  // 3. 与源书名共享 >=5 个连续完全相同的核心字符（如直接照搬原书半句）
  if (sourceNorm.length >= 5) {
    const lcs = longestCommonSubstringLen(targetNorm, sourceNorm);
    if (lcs >= 5) {
      return {
        leakedTerm: strippedSource.slice(0, 12),
        similarity: Math.max(76, computeTitleSimilarity(targetNorm, sourceNorm)),
      };
    }
  }

  return null;
}
