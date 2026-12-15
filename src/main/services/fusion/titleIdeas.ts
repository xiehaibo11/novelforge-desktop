import type { TitleGenerateRequest, TitleIdea } from '../../../shared/types';
import { normalizeBookTitle } from '../titleCheckService';
import { extractDynamicTitleContext } from './titleContext';
import type { DynamicTitleContext } from './titleContext';
import { genreSpecificTitles } from './titleGenreCandidates';
import { clamp } from './utils';

export function buildDynamicTitlesFromContext(
  ctx: DynamicTitleContext,
  count: number,
  salt = 0,
): TitleIdea[] {
  const styleLabel =
    ctx.styles.length > 0 ? ctx.styles.slice(0, 3).join(' · ') : `${ctx.domainLabel}自由混搭`;
  const candidates: Array<Omit<TitleIdea, 'id'>> = genreSpecificTitles(ctx, styleLabel);


  // 通用自由风格与跨界变异池（确保任何冷门/混搭题材与多次换名都有充足原创差异化候选）
  const saltPrefixes = [
    ['万象', '破界', '归途', '惊蛰', '长夜', '潮汐'],
    ['星野', '浮世', '青冥', '霜降', '逆光', '临渊'],
    ['沧澜', '烬火', '逐风', '昭明', '无疆', '听澜'],
  ];
  const prefixPack = saltPrefixes[salt % saltPrefixes.length];
  const p1 = prefixPack[0];
  const p2 = prefixPack[1];
  const p3 = prefixPack[2];
  const p4 = prefixPack[3];

  const openEndPool: Array<Omit<TitleIdea, 'id'>> = [
    {
      title: `《${p1}${ctx.primaryMotif}：我在${ctx.stageLabel}走出第二条路》`,
      angle: `原创精品 · ${styleLabel}`,
      hookScore: 94,
      reason: `跳出固有套路，围绕拆书核心元素「${ctx.primaryMotif}」构建高辨识度原创辨识名。`,
    },
    {
      title: `《当${ctx.primaryMotif}撞上${ctx.secondaryMotif}，整个${ctx.stageLabel}都变天了》`,
      angle: '双元素碰撞 · 自由混搭',
      hookScore: 93,
      reason: `把两类核心卖点直接并置制造化学反应，风格开放不受单一标签局限。`,
    },
    {
      title: `《${p2}纪事：从${ctx.primaryMotif}掀翻旧秩序》`,
      angle: '大气群像 · 强主线感',
      hookScore: 91,
      reason: '书名凝练耐看，适配严肃正剧、热血群像或慢热精品路线。',
    },
    {
      title: `《没人告诉我，${ctx.primaryMotif}还能这么玩出${ctx.hookConcept}》`,
      angle: '轻快反差 · 强网感',
      hookScore: 90,
      reason: '口语化起手自然拉近读者距离，轻松明快不落俗套。',
    },
    {
      title: `《${p3}之下：手握${ctx.secondaryMotif}的${ctx.protagonistLabel}》`,
      angle: '意象短名 · 悬念质感',
      hookScore: 89,
      reason: '短小精悍、辨识度极高，极难与全网口水长书名撞车。',
    },
    {
      title: `《坏消息：开局陷落${ctx.stageLabel}；好消息：我有${ctx.primaryMotif}》`,
      angle: '双反转爆点 · 强节奏',
      hookScore: 88,
      reason: '经典反转节奏，两句话立住困境与破局爽点。',
    },
    {
      title: `《${p4}时刻：我以${ctx.primaryMotif}改写${ctx.secondaryMotif}终局》`,
      angle: '宿命燃向 · 差异化原创',
      hookScore: 87,
      reason: '兼具情绪张力与高度原创辨识度，有效避开全网高频撞名词组。',
    },
    {
      title: `《从${ctx.primaryMotif}到${ctx.secondaryMotif}：我的规则我来定》`,
      angle: '爽利主导 · 题材不限',
      hookScore: 86,
      reason: '突出主角主动破局与掌控全局的畅快阅读预期。',
    },
  ];

  // 如果用户指定了自由风格词，根据 salt 轮换生成更贴合该风格词的专属标题
  if (ctx.styles.length > 0) {
    const customStyle = ctx.styles[salt % ctx.styles.length];
    openEndPool.unshift({
      title: `《${p1}之境：${ctx.primaryMotif}与${ctx.secondaryMotif}的${customStyle}变奏》`.length <= 24
        ? `《${p1}之境：${ctx.primaryMotif}与${ctx.secondaryMotif}的${customStyle}变奏》`
        : `《${p1}${ctx.primaryMotif}：${customStyle}破局录》`,
      angle: `定制风格 · ${customStyle}`,
      hookScore: 95,
      reason: `紧扣你指定的「${customStyle}」风格方向与拆书核心意象量身定制。`,
    });
  }

  const combinedPool = salt > 0 ? [...openEndPool, ...candidates] : [...candidates, ...openEndPool];
  const deduped: TitleIdea[] = [];
  const seenNorm = new Set<string>(ctx.avoidNormalized);

  for (let i = 0; i < combinedPool.length; i += 1) {
    const entry = combinedPool[i];
    const norm = normalizeBookTitle(entry.title);
    if (!norm || seenNorm.has(norm)) {
      continue;
    }
    seenNorm.add(norm);
    deduped.push({
      id: `title-gen-${Date.now()}-${salt}-${deduped.length + 1}`,
      ...entry,
    });
  }

  return deduped
    .sort((a, b) => b.hookScore - a.hookScore)
    .slice(0, count);
}

export function buildLocalTitles(req: TitleGenerateRequest): TitleIdea[] {
  const count = clamp(req.count ?? 8, 4, 12);
  const premise = req.premise.trim();
  const styles = req.styles.map((s) => s.trim()).filter((s) => s.length > 0);
  const keywords = req.keywords.map((k) => k.trim()).filter((k) => k.length > 0);
  const ctx = extractDynamicTitleContext(premise, keywords, styles);
  return buildDynamicTitlesFromContext(ctx, count, 0);
}
