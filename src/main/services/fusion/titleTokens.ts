import { DEFAULT_PROJECT } from '../../../shared/constants';
import { normalizeBookTitle } from '../titleCheck/normalize';

export const CODER_SIGNAL_REGEX =
  /程序员|代码|Bug|PR|热更新|热更|源码|屎山|空指针|内存泄漏|架构师|调试终端|单元测试|开源|404/i;

export function isStarterCoderProject(title: string, premise: string): boolean {
  const t = title.trim();
  const p = premise.trim();
  if (p === DEFAULT_PROJECT.premise.trim() || t === DEFAULT_PROJECT.title.trim()) {
    return true;
  }
  return (
    /穿进自己写的屎山网文|天道报错404|源码热更新终端|全栈程序员林默/.test(`${t} ${p}`)
  );
}

export const TITLE_STOP_PHRASES = new Set<string>([
  '我的',
  '你的',
  '他的',
  '这个',
  '那个',
  '怎么',
  '什么',
  '一个',
  '开始',
  '之后',
  '以后',
  '第一季',
  '第二季',
  '全本',
  '免费',
  '无女主',
  '单女主',
  '多女主',
  '无系统',
  '系统',
  '爽文',
  '小说',
  '故事',
  '脑洞',
  '热榜',
  '男频',
  '女频',
  '热门',
  '完结',
  '连载',
  '主角',
  '反派',
  '围绕',
  '展开',
  '核心',
  '通过',
  '开篇',
  '金手指',
  '钩子',
  '节奏',
  '爆款',
]);

/**
 * 全网通用的赛道大类词（不属于某本特定小说的专属 IP 名称），
 * 不作为“原书名泄漏”拦截对象，避免把正常玄幻/都市/悬疑大类词误杀。
 */
export const GENERIC_GENRE_TOKENS = new Set<string>([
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

export function extractCleanTokensFromText(raw: string): string[] {
  const cleaned = raw
    .replace(/《[^》]{1,40}》/g, ' ')
    .replace(/[《》【】\[\]()（）<>「」『』]/g, ' ')
    .replace(/第[一二三四五六七八九十\d]+[季部卷章]/g, ' ')
    .replace(/[，。！？：；、,.!?:;“”‘’'"~—…·\-_+/\\|]/g, ' ');
  const parts = cleaned
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && !TITLE_STOP_PHRASES.has(s));

  const out: string[] = [];
  const seen = new Set<string>();
  const push = (tok: string): void => {
    const trimmed = tok
      .replace(/^(我在|我靠|我把|我是|你怎么|你居然|刚想|开局|穿越|穿书|依托|凭借|主打|围绕)/, '')
      .trim();
    const candidate = trimmed.length >= 2 && trimmed.length <= 8 ? trimmed : tok.slice(0, 6);
    if (
      candidate.length >= 2 &&
      !TITLE_STOP_PHRASES.has(candidate) &&
      !seen.has(candidate)
    ) {
      seen.add(candidate);
      out.push(candidate);
    }
  };

  for (const part of parts) {
    if (part.length <= 8) {
      push(part);
    } else {
      // 从较长子句中截取核心动作/实体片段
      const segments = part.split(/(?:的|了|里|中|后|前|成|把|被|在|是|就|却|竟|都|与|和|及)/);
      for (const seg of segments) {
        if (seg.length >= 2 && seg.length <= 7) {
          push(seg);
        }
      }
    }
  }
  return out;
}

/**
 * 从参考书原书名中提取专属识别词作为“禁复用黑名单”，
 * 彻底杜绝融书起名时把原书名（如《惊鸿》《长生万古》《骇夜》）照搬塞进新书名。
 */
export function extractSourceTitleForbiddenTerms(sourceTitles: readonly string[]): string[] {
  const forbidden = new Set<string>();

  for (const rawTitle of sourceTitles) {
    const stripped = rawTitle
      .replace(/[《》【】\[\]()（）<>「」『』]/g, '')
      .replace(/第[一二三四五六七八九十\d]+[季部卷章]/g, '')
      .trim();
    const fullNorm = normalizeBookTitle(stripped);
    if (fullNorm.length >= 2) {
      // 完整短书名（2-8字，如“惊鸿”“长生万古”“十日终焉”“诡秘之主”）无条件拉黑
      if (fullNorm.length <= 8 && !GENERIC_GENRE_TOKENS.has(fullNorm)) {
        forbidden.add(fullNorm);
      }
    }

    // 切分书名中的冒号前缀/分句（如《骇夜：我在恐怖游戏里暴富》里的“骇夜”）
    const clauses = stripped
      .split(/[：:，,。！？!?\s·—\-_/|]+/)
      .map((c) => normalizeBookTitle(c))
      .filter((c) => c.length >= 2);

    for (const clause of clauses) {
      if (clause.length <= 7 && !GENERIC_GENRE_TOKENS.has(clause) && !TITLE_STOP_PHRASES.has(clause)) {
        forbidden.add(clause);
      }
      // 去掉常见网文口语起手词后，若剩余核心实体非通用大类词则拉黑（如“登上福布斯”->“福布斯”）
      const strippedLead = clause
        .replace(/^(?:我在|我靠|我以|我把|我是|我用|开局|让你|没让你|你怎么|竟然|居然|从|当|论|这个|那个|关于)/, '')
        .replace(/(?:了|啊|吧|呢|吗|呀|开始|之后|以后|之路|传说|传奇)$/, '');
      if (
        strippedLead.length >= 2 &&
        strippedLead.length <= 7 &&
        !GENERIC_GENRE_TOKENS.has(strippedLead) &&
        !TITLE_STOP_PHRASES.has(strippedLead)
      ) {
        forbidden.add(strippedLead);
      }
    }

    // 提取非通用的 2-6 字专属专名片段
    const subTokens = extractCleanTokensFromText(stripped);
    for (const tok of subTokens) {
      const normTok = normalizeBookTitle(tok);
      if (
        normTok.length >= 2 &&
        normTok.length <= 6 &&
        !GENERIC_GENRE_TOKENS.has(normTok) &&
        !TITLE_STOP_PHRASES.has(normTok)
      ) {
        // 2 字词仅当它是整本书名、冒号前缀，或整句切分出的独立短词时加入（避免误杀普通动词）
        if (normTok.length >= 3 || clauses.includes(normTok) || fullNorm === normTok) {
          forbidden.add(normTok);
        }
      }
    }
  }

  return Array.from(forbidden).sort((a, b) => b.length - a.length);
}

function longestCommonSubstringLen(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0 || n === 0) return 0;
  const dp = new Uint16Array(n + 1);
  let best = 0;
  for (let i = 1; i <= m; i += 1) {
    for (let j = n; j >= 1; j -= 1) {
      if (a.charCodeAt(i - 1) === b.charCodeAt(j - 1)) {
        const val = dp[j - 1] + 1;
        dp[j] = val;
        if (val > best) best = val;
      } else {
        dp[j] = 0;
      }
    }
  }
  return best;
}

/**
 * 检测候选书名是否“泄漏/复用”了任何源参考书的专属书名词，或与源书名存在 >=5 字连续重叠。
 */
export function findLeakedSourceToken(
  candidateTitle: string,
  forbiddenTokens: readonly string[],
  sourceFullNormTitles: readonly string[] = [],
): string | null {
  const normCandidate = normalizeBookTitle(candidateTitle);
  if (normCandidate.length === 0) {
    return null;
  }
  for (const token of forbiddenTokens) {
    const normTok = normalizeBookTitle(token);
    if (normTok.length >= 2 && !GENERIC_GENRE_TOKENS.has(normTok) && normCandidate.includes(normTok)) {
      return token;
    }
  }
  for (const srcNorm of sourceFullNormTitles) {
    if (srcNorm.length < 2) continue;
    if (normCandidate === srcNorm) {
      return srcNorm;
    }
    if (srcNorm.length <= 6 && !GENERIC_GENRE_TOKENS.has(srcNorm) && normCandidate.includes(srcNorm)) {
      return srcNorm;
    }
    if (srcNorm.length >= 5 && longestCommonSubstringLen(normCandidate, srcNorm) >= 5) {
      return srcNorm.slice(0, 8);
    }
  }
  return null;
}
