import type { DeconstructedBook } from '../../../shared/types';
import { normalizeBookTitle } from '../titleCheckService';
import { CODER_SIGNAL_REGEX, extractCleanTokensFromText, TITLE_STOP_PHRASES } from './titleTokens';

export interface DynamicTitleContext {
  readonly domainLabel: string;
  readonly secondDomainLabel: string;
  readonly primaryMotif: string;
  readonly secondaryMotif: string;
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
}

export function extractDynamicTitleContext(
  premise: string,
  keywords: readonly string[],
  styles: readonly string[],
  sources: readonly DeconstructedBook[] = [],
  extraAvoidTitles: readonly string[] = [],
): DynamicTitleContext {
  const sourceTitleTokens = sources.flatMap((s) => extractCleanTokensFromText(s.title));
  const sourceCategories = Array.from(
    new Set(
      sources
        .map((s) => s.category.trim())
        .filter((c) => c.length > 0 && c !== '脑洞热榜'),
    ),
  );
  const sourceTags = Array.from(
    new Set(
      sources
        .flatMap((s) => s.tags)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2 && !TITLE_STOP_PHRASES.has(t)),
    ),
  );
  const cleanKeywords = keywords
    .map((k) => k.trim())
    .filter((k) => k.length >= 2 && !TITLE_STOP_PHRASES.has(k));
  const cleanStyles = styles.map((s) => s.trim()).filter((s) => s.length > 0);

  const combined = [
    ...sources.map((s) => `${s.title} ${s.category} ${s.tags.join(' ')} ${s.coreHook}`),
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
  const isXuanhuanFolk = /玄幻|仙侠|修仙|神通|野神|香火|宗门|灵气|妖|魔|道|剑|飞升|秘境|炼丹|凡人/.test(
    combined,
  );
  const isHistoryFarm = /历史|古代|朝堂|皇帝|种田|基建|村庄|致富|大宋|大明|大唐|三国|年代|七零|八零|赶海/.test(
    combined,
  );
  const isRomance = /现言|古言|甜宠|豪门|总裁|宫斗|宅斗|先婚后爱|离婚|读心|快穿|白月光|大女主|言情/.test(
    combined,
  );
  const isScifiApoc = /科幻|末世|废土|星际|机甲|丧尸|囤货|灾变|赛博|庇护所/.test(combined);

  const motifPool = Array.from(
    new Set([
      ...sourceTitleTokens,
      ...cleanKeywords,
      ...sourceTags,
      ...sourceCategories,
      ...extractCleanTokensFromText(premise).slice(0, 4),
    ]),
  ).filter((m) => m.length >= 2 && m.length <= 8);

  const primaryMotif =
    motifPool[0] ??
    (isHorrorSuspense
      ? '惊悚禁区'
      : isUrbanBiz
        ? '商业风云'
        : isGameData
          ? '秘境神格'
          : isXuanhuanFolk
            ? '大道神通'
            : isHistoryFarm
              ? '盛世谋局'
              : isRomance
                ? '命运剧本'
                : isScifiApoc
                  ? '废土纪元'
                  : '万界奇遇');

  const secondaryMotif =
    motifPool.find((m) => m !== primaryMotif && !m.includes(primaryMotif) && !primaryMotif.includes(m)) ??
    sourceCategories[1] ??
    sourceCategories[0] ??
    (isGameData
      ? '法则词条'
      : isUrbanBiz
        ? '万亿版图'
        : isHorrorSuspense
          ? '诡异法则'
          : isXuanhuanFolk
            ? '山河香火'
            : isHistoryFarm
              ? '天下大势'
              : isRomance
                ? '深情棋局'
                : '未知彼岸');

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
        ? '点石成金的财富视野'
        : /规则|诡异|恐怖/.test(combined)
          ? '规则破绽推演'
          : /面板|词条|刷级|系统/.test(combined)
            ? '进化面板'
            : /读心|弹幕/.test(combined)
              ? '心声弹幕'
              : /神通|悟性/.test(combined)
                ? '逆天神通悟性'
                : isCoder
                  ? '源码热更新权限'
                  : '专属奇遇底牌';

  const protagonistLabel = /大学|毕业|学生/.test(combined)
    ? '大四少年'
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
    motifPool[2] ??
    (isUrbanBiz && isGameData
      ? '跨界变现'
      : isHorrorSuspense
        ? '规则反杀'
        : isUrbanBiz
          ? '白手登顶'
          : isGameData
            ? '隐藏成神'
            : isXuanhuanFolk
              ? '香火封神'
              : isHistoryFarm
                ? '逆天改命'
                : isRomance
                  ? '反向拿捏'
                  : '改写终局');

  const avoidNormalized = new Set<string>(
    [...sources.map((s) => s.title), ...extraAvoidTitles]
      .map((t) => normalizeBookTitle(t))
      .filter((t) => t.length > 0),
  );

  return {
    domainLabel,
    secondDomainLabel,
    primaryMotif,
    secondaryMotif,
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
  };
}
