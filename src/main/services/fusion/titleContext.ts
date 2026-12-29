import type { DeconstructedBook } from '../../../shared/types';
import { normalizeBookTitle } from '../titleCheck/normalize';
import {
  CODER_SIGNAL_REGEX,
  TITLE_STOP_PHRASES,
  extractCleanTokensFromText,
  extractSourceTitleForbiddenTerms,
  findLeakedSourceToken,
} from './titleTokens';
import { buildGenreNativeMotifPool } from './genreMotifPool';

export interface DynamicTitleContext {
  readonly domainLabel: string;
  readonly secondDomainLabel: string;
  readonly primaryMotif: string;
  readonly secondaryMotif: string;
  readonly motifChoices: readonly string[];
  readonly hookConcept: string;
  readonly cheatLabel: string;
  readonly stageLabel: string;
  readonly protagonistLabel: string;
  readonly styles: readonly string[];
  readonly isCoder: boolean;
  readonly isUrbanBiz: boolean;
  readonly isGameData: boolean;
  readonly isHorrorSuspense: boolean;
  readonly isXuanhuanFolk: boolean;
  readonly isHistoryFarm: boolean;
  readonly isRomance: boolean;
  readonly isScifiApoc: boolean;
  readonly avoidNormalized: ReadonlySet<string>;
  readonly forbiddenSourceTokens: readonly string[];
  readonly sourceFullNormTitles: readonly string[];
}


export function extractDynamicTitleContext(
  premise: string,
  keywords: readonly string[],
  styles: readonly string[],
  sources: readonly DeconstructedBook[] = [],
  extraAvoidTitles: readonly string[] = [],
): DynamicTitleContext {
  // 1. 先建立「原书名专属词黑名单」：融书只取拆解出的故事基因，严禁把参考书原书名当卖点词复写进新书名！
  const allReferenceTitles = [...sources.map((s) => s.title), ...extraAvoidTitles];
  const forbiddenSourceTokens = extractSourceTitleForbiddenTerms(sources.map((s) => s.title));
  const sourceFullNormTitles = sources
    .map((s) => normalizeBookTitle(s.title))
    .filter((t) => t.length > 0);

  const isCleanMotif = (token: string): boolean => {
    const trimmed = token.trim();
    if (trimmed.length < 2 || trimmed.length > 7 || TITLE_STOP_PHRASES.has(trimmed)) {
      return false;
    }
    return findLeakedSourceToken(trimmed, forbiddenSourceTokens, sourceFullNormTitles) === null;
  };

  const sourceCategories = Array.from(
    new Set(
      sources
        .map((s) => s.category.trim())
        .filter((c) => c.length >= 2 && c !== '脑洞热榜' && isCleanMotif(c)),
    ),
  );
  const sourceTags = Array.from(
    new Set(
      sources
        .flatMap((s) => s.tags)
        .map((t) => t.trim())
        .filter((t) => isCleanMotif(t)),
    ),
  );
  const cleanKeywords = keywords
    .map((k) => k.trim())
    .filter((k) => isCleanMotif(k));
  const cleanStyles = styles.map((s) => s.trim()).filter((s) => s.length > 0);

  // 2. 题材识别语料保留全部信息（包含原书分类、简介、金手指与标签），但起名词池剥离原书名！
  const combined = [
    ...sources.map(
      (s) =>
        `${s.title} ${s.category} ${s.tags.join(' ')} ${s.coreHook} ${s.goldenFingerPattern}`,
    ),
    premise,
    ...cleanKeywords,
    ...cleanStyles,
  ].join(' ');

  const isCoder = CODER_SIGNAL_REGEX.test(combined);
  const isUrbanBiz = /都市|福布斯|商战|神豪|暴富|职场|首富|金融|创业|毕业|资本|资产|高武|异能|鉴宝|神医/.test(
    combined,
  );
  const isGameData = /游戏|挖矿|副本|刷级|成神|面板|词条|数据化|网游|掉落|爆率|玩家|职业|攻略|升级/.test(
    combined,
  );
  const isHorrorSuspense = /恐怖|诡异|灵异|怪谈|骇夜|惊悚|鬼|凶宅|禁区|无限流|规则|悬疑|探案|推理/.test(
    combined,
  );
  const isXuanhuanFolk = /玄幻|仙侠|修仙|神通|野神|香火|宗门|灵气|妖|魔|道|剑|飞升|秘境|炼丹|凡人|长生|悟性/.test(
    combined,
  );
  const isHistoryFarm = /历史|古代|朝堂|皇帝|种田|基建|村庄|致富|大宋|大明|大唐|三国|年代|七零|八零|赶海/.test(
    combined,
  );
  const isRomance = /现言|古言|甜宠|豪门|总裁|宫斗|宅斗|先婚后爱|离婚|读心|快穿|白月光|大女主|言情/.test(
    combined,
  );
  const isScifiApoc = /科幻|末世|废土|星际|机甲|丧尸|囤货|灾变|赛博|庇护所/.test(combined);

  // 3. 从拆书后的「金手指模式 + 核心钩子 + 标签 + 梗概」提取去名化机制词，而非原书标题词！
  const mechanicTokens = sources
    .flatMap((s) =>
      extractCleanTokensFromText(`${s.goldenFingerPattern} ${s.coreHook}`).filter((t) =>
        isCleanMotif(t),
      ),
    )
    .filter((t) => !/主打|融合|核心|围绕|保证|展开|爽感|读者|代入|快速|结构|基因/.test(t));

  const premiseTokens = extractCleanTokensFromText(premise).filter((t) => isCleanMotif(t));

  const genreNativePool = buildGenreNativeMotifPool({
    isCoder,
    isUrbanBiz,
    isGameData,
    isHorrorSuspense,
    isXuanhuanFolk,
    isHistoryFarm,
    isRomance,
    isScifiApoc,
  }).filter((t) => isCleanMotif(t));

  // 优先放入干净的题材原生高辨识卖点词 + 用户主动关键词 + 去名化标签 + 拆书机制词
  const motifChoices = Array.from(
    new Set([
      ...cleanKeywords.filter((k) => k.length >= 2 && k.length <= 6),
      ...genreNativePool,
      ...sourceTags.filter((t) => t.length >= 2 && t.length <= 5),
      ...mechanicTokens.slice(0, 6),
      ...premiseTokens.slice(0, 4),
      ...sourceCategories,
    ]),
  )
    .filter((m) => isCleanMotif(m))
    .slice(0, 10);

  const primaryMotif = motifChoices[0] ?? '逆天底牌';
  const secondaryMotif =
    motifChoices.find((m) => m !== primaryMotif && !m.includes(primaryMotif) && !primaryMotif.includes(m)) ??
    motifChoices[1] ??
    '隐藏法则';

  const domainLabel =
    sourceCategories[0] ??
    (isHorrorSuspense
      ? '诡异副本'
      : isUrbanBiz
        ? '都市江湖'
        : isGameData
          ? '异界网游'
          : isXuanhuanFolk
            ? '玄幻天下'
            : isHistoryFarm
              ? '风起乱世'
              : isRomance
                ? '红尘情局'
                : isScifiApoc
                  ? '星海废土'
                  : '新世界');

  const secondDomainLabel =
    sourceCategories[1] ??
    (isGameData && !domainLabel.includes('游戏')
      ? '游戏世界'
      : isUrbanBiz && !domainLabel.includes('都市')
        ? '现代都市'
        : isHorrorSuspense && !domainLabel.includes('灵异')
          ? '诡秘禁区'
          : isXuanhuanFolk && !domainLabel.includes('玄幻')
            ? '修行界'
            : secondaryMotif);

  const stageLabel = isHorrorSuspense
    ? '禁区深处'
    : isGameData && isUrbanBiz
      ? '双界之间'
      : isGameData
        ? '全服秘境'
        : isUrbanBiz
          ? '现代都市'
          : isXuanhuanFolk
            ? '苍茫九州'
            : isHistoryFarm
              ? '乱世山河'
              : isRomance
                ? '名利场中'
                : isScifiApoc
                  ? '终末废土'
                  : '风起云涌的异界';

  const cheatLabel = /挖矿/.test(combined)
    ? '神级矿脉词条'
    : /香火|野神|庇护/.test(combined)
      ? '香火愿力神格'
      : /福布斯|商战|首富|致富|暴富/.test(combined)
        ? '财富先知视野'
        : /规则|诡异|恐怖/.test(combined)
          ? '规则破绽推演'
          : /面板|词条|刷级|系统/.test(combined)
            ? '进化面板'
            : /读心|弹幕/.test(combined)
              ? '心声弹幕'
              : /剑|炼丹|废丹|悟性|神通|长生/.test(combined)
                ? '逆天悟性面板'
                : isCoder
                  ? '源码热更新权限'
                  : '专属奇遇底牌';

  const protagonistLabel = /大学|毕业|学生/.test(combined)
    ? '大四少年'
    : /杂役|废丹|弟子/.test(combined)
      ? '外门杂役'
      : /野神|香火|神通/.test(combined)
        ? '无名野神'
        : /玩家|挖矿|副本/.test(combined)
          ? '隐藏玩家'
          : /女主|千金|娘娘|王妃/.test(combined)
            ? '清醒大女主'
            : isHistoryFarm
              ? '寒门谋士'
              : isHorrorSuspense
                ? '守夜旅人'
                : isCoder
                  ? '全栈架构师'
                  : '破局者';

  const hookConcept =
    motifChoices[2] ??
    (isUrbanBiz && isGameData
      ? '跨界变现'
      : isHorrorSuspense
        ? '规则反杀'
        : isUrbanBiz
          ? '白手登顶'
          : isGameData
            ? '隐藏成神'
            : isXuanhuanFolk
              ? '一剑证道'
              : isHistoryFarm
                ? '逆天改命'
                : isRomance
                  ? '反向拿捏'
                  : '改写终局');

  const avoidNormalized = new Set<string>(
    allReferenceTitles
      .map((t) => normalizeBookTitle(t))
      .filter((t) => t.length > 0),
  );

  return {
    domainLabel,
    secondDomainLabel,
    primaryMotif,
    secondaryMotif,
    motifChoices: motifChoices.length > 0 ? motifChoices : [primaryMotif, secondaryMotif],
    hookConcept,
    cheatLabel,
    stageLabel,
    protagonistLabel,
    styles: cleanStyles,
    isCoder,
    isUrbanBiz,
    isGameData,
    isHorrorSuspense,
    isXuanhuanFolk,
    isHistoryFarm,
    isRomance,
    isScifiApoc,
    avoidNormalized,
    forbiddenSourceTokens,
    sourceFullNormTitles,
  };
}
