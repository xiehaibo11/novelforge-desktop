import type { TitleGenerateRequest, TitleIdea } from '../../../shared/types';
import { computeTitleSimilarity, normalizeBookTitle } from '../titleCheckService';
import { extractDynamicTitleContext } from './titleContext';
import type { DynamicTitleContext } from './titleContext';
import { genreSpecificTitles } from './titleGenreCandidates';
import { findLeakedSourceToken } from './titleTokens';
import { clamp } from './utils';

function pickMotifAt(ctx: DynamicTitleContext, idx: number, fallback: string): string {
  if (ctx.motifChoices.length === 0) {
    return fallback;
  }
  return ctx.motifChoices[idx % ctx.motifChoices.length] ?? fallback;
}

export function filterAndDiversifyTitles(
  candidates: ReadonlyArray<TitleIdea>,
  options: {
    readonly avoidNormalized: ReadonlySet<string>;
    readonly forbiddenSourceTokens: readonly string[];
    readonly sourceFullNormTitles: readonly string[];
    readonly count: number;
  },
): TitleIdea[] {
  const accepted: TitleIdea[] = [];
  const seenNorm = new Set<string>(options.avoidNormalized);

  for (const item of candidates) {
    const norm = normalizeBookTitle(item.title);
    if (!norm || norm.length < 4 || seenNorm.has(norm)) {
      continue;
    }
    // 1. 严禁泄漏任何原参考书的专属书名词或 >=5 字连续片段
    if (
      findLeakedSourceToken(
        item.title,
        options.forbiddenSourceTokens,
        options.sourceFullNormTitles,
      ) !== null
    ) {
      continue;
    }
    // 2. 批内差异化守卫：拒绝与已入选候选相似度 >= 58% 的换皮重复名
    const tooCloseToAccepted = accepted.some(
      (prev) => computeTitleSimilarity(prev.title, item.title) >= 58,
    );
    if (tooCloseToAccepted) {
      continue;
    }

    seenNorm.add(norm);
    accepted.push(item);
    if (accepted.length >= options.count) {
      break;
    }
  }

  return accepted;
}

export function buildDynamicTitlesFromContext(
  ctx: DynamicTitleContext,
  count: number,
  salt = 0,
): TitleIdea[] {
  const styleLabel =
    ctx.styles.length > 0 ? ctx.styles.slice(0, 3).join(' · ') : `${ctx.domainLabel}自由混搭`;
  const genrePool: Array<Omit<TitleIdea, 'id'>> = genreSpecificTitles(ctx, styleLabel);

  // 原创高点击跨界变异池（遵循番茄 8-16 字直白爽感公式，杜绝“A与B的XX变奏”等机械文艺拼接）
  const saltPrefixes = [
    ['破界', '惊蛰', '长夜', '潮汐', '问道', '无双'],
    ['青冥', '霜降', '逆光', '临渊', '孤城', '烬火'],
    ['沧澜', '逐风', '昭明', '听澜', '扶摇', '断岳'],
  ];
  const prefixPack = saltPrefixes[salt % saltPrefixes.length];
  const p1 = prefixPack[0];
  const p2 = prefixPack[1];
  const p3 = prefixPack[2];
  const p4 = prefixPack[3];

  const m0 = pickMotifAt(ctx, salt, ctx.primaryMotif);
  const m1 = pickMotifAt(ctx, salt + 1, ctx.secondaryMotif);
  const m2 = pickMotifAt(ctx, salt + 2, ctx.hookConcept);
  const m3 = pickMotifAt(ctx, salt + 3, ctx.cheatLabel);
  const m4 = pickMotifAt(ctx, salt + 4, ctx.primaryMotif);
  const m5 = pickMotifAt(ctx, salt + 5, ctx.secondaryMotif);

  const openEndPool: Array<Omit<TitleIdea, 'id'>> = [
    {
      title: `《让你当${ctx.protagonistLabel}，你反手拿${m0}掀了桌子？》`,
      angle: '反差搞事 · 番茄高点击',
      hookScore: 95,
      reason: `采用番茄高转化反差问句，围绕拆书核心机制「${m0}」原创起名，完全避开原书字面复用。`,
    },
    {
      title: `《别人还在拼命，我靠${m1}在${ctx.stageLabel}悄悄无敌》`,
      angle: '群体对比 · 爽感直给',
      hookScore: 94,
      reason: `用“别人X我却Y”强反差对比立住卖点，8–16 字手机端一眼看懂爽点。`,
    },
    {
      title: `《${p1}之下：唯有我看穿了${m2}的隐藏规则》`,
      angle: '悬念高概念 · 差异化原创',
      hookScore: 92,
      reason: '凝练带画面感，突出主角独占信息差优势，不易与全网套路名撞车。',
    },
    {
      title: `《${ctx.protagonistLabel}开局：我的${m3}每天自动进化》`,
      angle: '身份+金手指 · 节奏直白',
      hookScore: 91,
      reason: '身份开局搭配清晰外挂成长预期，算法标签识别度高。',
    },
    {
      title: `《坏消息：开局陷落${ctx.stageLabel}；好消息：我有${m4}》`,
      angle: '双反转爆点 · 强节奏',
      hookScore: 90,
      reason: '经典反转节奏，两句话立住开局绝境与反杀底牌。',
    },
    {
      title: `《${p2}纪事：从${m5}开始掀翻旧秩序》`,
      angle: '大气群像 · 正剧精品',
      hookScore: 89,
      reason: '书名耐看大气，适配热血升级、权谋正剧或慢热精品路线。',
    },
    {
      title: `《${p3}时刻：我以${m0}改写${ctx.stageLabel}终局》`,
      angle: '宿命燃向 · 差异化原创',
      hookScore: 88,
      reason: '兼具情绪张力与高度原创辨识度，有效避开全网高频撞名词组。',
    },
    {
      title: `《${p4}奇录：手握${m1}的${ctx.protagonistLabel}》`,
      angle: '凝练短名 · 高辨识度',
      hookScore: 87,
      reason: '10 字以内精悍短名，极具品牌识别度且极难撞名。',
    },
  ];

  // 若用户填写了具体风格词，用该风格气质微调第一条的定位，但绝不把风格标签生硬拼进书名里！
  if (ctx.styles.length > 0) {
    const customStyle = ctx.styles[salt % ctx.styles.length];
    openEndPool[0] = {
      ...openEndPool[0],
      angle: `${customStyle} · 高转化反差`,
      reason: `紧扣「${customStyle}」调性与拆书核心机制「${m0}」量身原创，拒绝照搬参考书原名。`,
    };
  }

  const combinedPool = salt > 0 ? [...openEndPool, ...genrePool] : [...genrePool, ...openEndPool];
  const asIdeas: TitleIdea[] = combinedPool
    .sort((a, b) => b.hookScore - a.hookScore)
    .map((entry, idx) => ({
      id: `title-gen-${Date.now()}-${salt}-${idx + 1}`,
      ...entry,
    }));

  const filtered = filterAndDiversifyTitles(asIdeas, {
    avoidNormalized: ctx.avoidNormalized,
    forbiddenSourceTokens: ctx.forbiddenSourceTokens,
    sourceFullNormTitles: ctx.sourceFullNormTitles,
    count,
  });

  // 极端兜底：若源书名极其宽泛导致过滤后条数不足，使用全原创盐值短名补齐
  if (filtered.length < count) {
    const safeFallbacks: TitleIdea[] = [
      `《${p1}破局：我在${ctx.stageLabel}另立新规》`,
      `《${p2}之上：从零打穿${ctx.stageLabel}》`,
      `《${p3}无双：开局激活${ctx.cheatLabel}》`,
      `《${p4}问鼎：我的规矩就是法则》`,
      `《绝境掀桌：这个${ctx.protagonistLabel}不按套路出牌》`,
      `《暗流之上：一念改写全城棋局》`,
    ].map((title, i) => ({
      id: `title-safe-${Date.now()}-${salt}-${i + 1}`,
      title,
      angle: `高原创避撞 · ${styleLabel}`,
      hookScore: 86 - i,
      reason: '完全剥离原书字面元素的高辨识原创替补书名，确保不重名、不碰瓷。',
    }));

    const existingNorms = new Set<string>([
      ...ctx.avoidNormalized,
      ...filtered.map((f) => normalizeBookTitle(f.title)),
    ]);
    const extra = filterAndDiversifyTitles(safeFallbacks, {
      avoidNormalized: existingNorms,
      forbiddenSourceTokens: ctx.forbiddenSourceTokens,
      sourceFullNormTitles: ctx.sourceFullNormTitles,
      count: count - filtered.length,
    });
    return [...filtered, ...extra];
  }

  return filtered;
}

export function buildLocalTitles(req: TitleGenerateRequest): TitleIdea[] {
  const count = clamp(req.count ?? 8, 4, 12);
  const premise = req.premise.trim();
  const styles = req.styles.map((s) => s.trim()).filter((s) => s.length > 0);
  const keywords = req.keywords.map((k) => k.trim()).filter((k) => k.length > 0);
  const ctx = extractDynamicTitleContext(premise, keywords, styles);
  return buildDynamicTitlesFromContext(ctx, count, 0);
}
