import type {
  FanqieBook,
  FusionMatchKind,
  FusionRecommendRequest,
  FusionRecommendResponse,
  FusionRecommendationItem,
} from '../../../shared/types';
import { FANQIE_CATEGORIES } from '../../../shared/constants';
import { CURATED_FANQIE_SNAPSHOT } from './snapshot';
import { fetchRanking } from './ranking';
import { detectFusionCluster } from './fusionClusters';
import type { FanqieRuntime } from './runtime';

export async function recommendFusionCompanions(
  rt: FanqieRuntime,
  req: FusionRecommendRequest,
  deconstructedBookIds: ReadonlySet<string> = new Set(),
): Promise<FusionRecommendResponse> {
  const seed = req.seedBook;
  const limit = Math.min(12, Math.max(4, Math.round(req.limit ?? 8)));
  const cleanSeedTitle = seed.title.replace(/^《|》$/g, '').trim() || seed.title;
  const seedNormTitle = cleanSeedTitle.replace(/[\s，。！？：；、,.!?:;《》]/g, '').toLowerCase();
  const seedCorpus = `${cleanSeedTitle} ${seed.category} ${seed.tags.join(' ')} ${seed.abstract}`;


  const seedCluster = detectFusionCluster(seed, seedCorpus);

  // 匹配最贴合的 1-2 个番茄公开分类子榜 ID
  const matchedCatIds: string[] = [];
  for (const cat of FANQIE_CATEGORIES) {
    if (
      cat.name === seed.category ||
      seed.tags.some((t) => t === cat.name || cat.name.includes(t) || t.includes(cat.name))
    ) {
      if (!matchedCatIds.includes(cat.id)) {
        matchedCatIds.push(cat.id);
      }
    }
  }
  for (const cid of seedCluster.categoryIds) {
    if (matchedCatIds.length >= 2) {
      break;
    }
    if (!matchedCatIds.includes(cid)) {
      matchedCatIds.push(cid);
    }
  }
  const targetCategoryIds = matchedCatIds.slice(0, 2);
  const matchedCategoryNames = targetCategoryIds
    .map((id) => FANQIE_CATEGORIES.find((c) => c.id === id)?.name)
    .filter((n): n is string => Boolean(n));

  // 提取核心主题关键词（用于公开搜索补充 & 相似度打分）
  const motifRegex =
    /东方玄幻|传统玄幻|玄幻脑洞|东方仙侠|规则怪谈|无限流|恐怖游戏|都市高武|都市脑洞|都市商战|现言脑洞|古言脑洞|宫斗宅斗|科幻末世|游戏异界|历史脑洞|神通|异骨|血脉|修仙|宗门|剑道|炼丹|镇魔|野神|香火|灵异|诡异|惊悚|副本|神豪|暴富|商战|福布斯|挖矿|词条|面板|系统|穿越|穿书|重生|迪化|幕后|群像|无女主|种田|基建|权谋|甜宠|读心|弹幕|快穿|末世|废土|星际|机甲|架空/g;
  const rawMotifs = [
    seed.category.trim(),
    ...seed.tags.map((t) => t.trim()),
    ...(seedCorpus.match(motifRegex) ?? []),
  ].filter((k) => k.length >= 2 && k !== '脑洞热榜');
  const extractedKeywords = Array.from(new Set(rawMotifs)).slice(0, 6);

  // 收集候选池：本地已载入池 + 实时公开分类子榜 + 1 次关键词公开搜书
  const mergedCandidates = new Map<string, FanqieBook>();
  const addCandidate = (b: FanqieBook): void => {
    if (b.bookId === seed.bookId) {
      return;
    }
    const norm = b.title.replace(/[\s，。！？：；、,.!?:;《》]/g, '').toLowerCase();
    if (!norm || norm === seedNormTitle) {
      return;
    }
    if (!mergedCandidates.has(b.bookId)) {
      mergedCandidates.set(b.bookId, b);
    }
  };

  for (const poolBook of req.candidatePool ?? []) {
    addCandidate(poolBook);
  }

  let liveHitCount = 0;
  let cachedHitCount = 0;
  const warnings: string[] = [];

  for (const cid of targetCategoryIds) {
    const catMeta = FANQIE_CATEGORIES.find((c) => c.id === cid);
    try {
      const res = await fetchRanking(rt, {
        mode: 'category',
        channel: catMeta?.channel ?? seed.channel ?? 'male',
        rankType: 'read',
        categoryId: cid,
        limit: 20,
        pages: 1,
      });
      if (res.source === 'live-api') liveHitCount += 1;
      else if (res.source === 'cached') cachedHitCount += 1;
      for (const b of res.books) {
        addCandidate(b);
      }
    } catch (err: unknown) {
      warnings.push(err instanceof Error ? err.message : '分类推荐拉取失败');
    }
  }

  const searchKeyword =
    extractedKeywords.find((k) => k.length >= 2 && !matchedCategoryNames.includes(k)) ??
    extractedKeywords[0];
  if (searchKeyword) {
    try {
      const searchRes = await fetchRanking(rt, {
        mode: 'search',
        channel: seed.channel ?? 'male',
        rankType: 'read',
        keyword: searchKeyword,
        limit: 12,
        pages: 1,
      });
      if (searchRes.source === 'live-api') liveHitCount += 1;
      else if (searchRes.source === 'cached') cachedHitCount += 1;
      for (const b of searchRes.books) {
        addCandidate(b);
      }
    } catch {
      // 搜书补充失败不影响分类推荐结果
    }
  }

  // 如果离线且候选池仍偏少，补入内置快照书目保证离线也能正常推荐
  if (mergedCandidates.size < 4) {
    for (const snap of CURATED_FANQIE_SNAPSHOT) {
      addCandidate(snap);
    }
  }

  const seedTagSet = new Set(
    [seed.category, ...seed.tags]
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length > 0),
  );
  const seedKeywordSet = new Set(extractedKeywords.map((k) => k.toLowerCase()));

  const scoredAll: FusionRecommendationItem[] = [];
  for (const cand of mergedCandidates.values()) {
    const candCorpus = `${cand.title} ${cand.category} ${cand.tags.join(' ')} ${cand.abstract}`;
    const candCluster = detectFusionCluster(seed, candCorpus);
    const sameCluster = candCluster.id === seedCluster.id && seedCluster.id !== 'general';
    const exactCategory =
      cand.category.trim().length > 0 &&
      seed.category.trim().length > 0 &&
      (cand.category.trim() === seed.category.trim() ||
        cand.tags.some((t) => t.trim() === seed.category.trim()) ||
        seed.tags.some((t) => t.trim() === cand.category.trim()));

    const sharedTraits: string[] = [];
    for (const tag of [cand.category, ...cand.tags]) {
      const clean = tag.trim();
      if (clean.length > 0 && seedTagSet.has(clean.toLowerCase()) && !sharedTraits.includes(clean)) {
        sharedTraits.push(clean);
      }
    }
    for (const kw of extractedKeywords) {
      if (
        candCorpus.toLowerCase().includes(kw.toLowerCase()) &&
        !sharedTraits.includes(kw) &&
        sharedTraits.length < 4
      ) {
        sharedTraits.push(kw);
      }
    }

    let rawScore = 54;
    if (sameCluster) rawScore += 22;
    if (exactCategory) rawScore += 12;
    rawScore += Math.min(20, sharedTraits.length * 7);
    if (cand.score >= 9.4) rawScore += 6;
    else if (cand.score >= 9.0) rawScore += 4;
    else if (cand.score >= 8.5) rawScore += 2;
    if (cand.source === 'live-api') rawScore += 2;

    const matchScore = Math.min(99, Math.max(62, Math.round(rawScore)));

    let matchKind: FusionMatchKind;
    let matchLabel: string;
    let reason: string;

    if (sameCluster && (exactCategory || sharedTraits.length >= 1)) {
      matchKind = 'same-genre';
      matchLabel = '同类强强';
      const traitText = sharedTraits.slice(0, 3).join('、') || seedCluster.label;
      reason = `与《${cleanSeedTitle}》同属「${seedCluster.label}」高热赛道，共享「${traitText}」核心基因（${cand.score.toFixed(1)}分），适合融合强化世界观厚度与成长爽感。`;
    } else if (sharedTraits.length >= 1 || sameCluster) {
      matchKind = 'tag-synergy';
      matchLabel = '卖点互补';
      const traitText = sharedTraits.slice(0, 3).join('、') || cand.category;
      reason = `围绕「${traitText}」形成爽点共振，可借鉴其${cand.category}节奏与金手指设计，与《${cleanSeedTitle}》互补提升开篇留存。`;
    } else {
      matchKind = 'cross-genre';
      matchLabel = '跨界破圈';
      reason = `「${cand.category}」高人气代表作（${cand.score.toFixed(1)}分），与《${cleanSeedTitle}》跨题材碰撞易产出强反差、低同质化的原创爆款设定。`;
    }

    // 过滤掉完全无关的低分项
    if (matchKind === 'cross-genre' && cand.score < 8.8 && !seedKeywordSet.size) {
      continue;
    }

    scoredAll.push({
      book: cand,
      matchScore,
      matchKind,
      matchLabel,
      reason,
      sharedTraits: sharedTraits.slice(0, 4),
      alreadyDeconstructed: deconstructedBookIds.has(cand.bookId),
    });
  }

  scoredAll.sort((a, b) => b.matchScore - a.matchScore || b.book.score - a.book.score);

  // 均衡精选：优先 5 本同类强强 + 2 本卖点互补 + 1 本跨界破圈，不足则按总分顺补
  const picked: FusionRecommendationItem[] = [];
  const pickedIds = new Set<string>();
  const takeKind = (kind: FusionMatchKind, maxTake: number): void => {
    let taken = 0;
    for (const item of scoredAll) {
      if (taken >= maxTake || picked.length >= limit) break;
      if (item.matchKind === kind && !pickedIds.has(item.book.bookId)) {
        picked.push(item);
        pickedIds.add(item.book.bookId);
        taken += 1;
      }
    }
  };

  takeKind('same-genre', Math.max(4, limit - 3));
  takeKind('tag-synergy', 2);
  takeKind('cross-genre', 2);
  for (const item of scoredAll) {
    if (picked.length >= limit) break;
    if (!pickedIds.has(item.book.bookId)) {
      picked.push(item);
      pickedIds.add(item.book.bookId);
    }
  }

  picked.sort((a, b) => b.matchScore - a.matchScore);

  const source: 'live-api' | 'cached' | 'offline-snapshot' =
    liveHitCount > 0 ? 'live-api' : cachedHitCount > 0 ? 'cached' : 'offline-snapshot';

  return {
    seedTitle: cleanSeedTitle,
    extractedKeywords,
    matchedCategoryNames,
    recommendations: picked,
    source,
    fetchedAt: new Date().toISOString(),
    ...(warnings.length > 0 && source === 'offline-snapshot'
      ? { warning: `当前离线或接口波动，已基于本地书池生成相近融书推荐。` }
      : {}),
  };
}
