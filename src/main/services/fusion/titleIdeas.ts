import type { TitleIdea } from '../../../shared/types';
import { signatureCrafts } from './titleConcepts';
import { bookTitleBody } from '../../../shared/bookTitle';
import { computeTitleSimilarity, normalizeBookTitle } from '../titleCheck/normalize';
import { collectPlotTerms, isSpecific, plotPairs, plotText, type TitlePlot } from './titleGenreCandidates';
import { extractSourceTitleForbiddenTerms, findLeakedSourceToken } from './titleTokens';

interface NamingOptions {
  readonly sources: readonly string[];
  readonly avoid?: readonly string[];
  readonly proposals?: unknown;
  readonly count?: number;
}

interface Candidate {
  readonly name: string;
  readonly angle: string;
  readonly evidence: string[];
  readonly score: number;
  readonly reason?: string;
}

// 模型的角度、营销理由和自评分均不作为证据。允许原文专名，或把两个真实意象合成短名。
function evidenceFor(name: string, text: string): string[] {
  if (text.includes(name)) return [name];
  for (let i = 2; i <= name.length - 2; i++) {
    const a = name.slice(0, i);
    const b = name.slice(i).replace(/^[之的与]/, '');
    if (isSpecific(a) && isSpecific(b) && text.includes(a) && text.includes(b)) return [a, b];
  }
  return [];
}

function modelNames(raw: unknown): string[] {
  const list = raw && typeof raw === 'object' && 'titles' in raw ? raw.titles : raw;
  if (!Array.isArray(list)) return [];
  return list.slice(0, 24).flatMap((item: unknown) => {
    const value = item && typeof item === 'object' && 'title' in item ? item.title : item;
    return typeof value === 'string' ? [bookTitleBody(value)] : [];
  });
}

export function buildPlotTitles(plot: TitlePlot, options: NamingOptions): TitleIdea[] {
  const text = plotText(plot);
  const terms = collectPlotTerms(text);
  const forbidden = extractSourceTitleForbiddenTerms(options.sources);
  const sources = options.sources.map(normalizeBookTitle);
  const avoid = (options.avoid ?? []).map(normalizeBookTitle).filter(Boolean);
  const pool: Candidate[] = [];
  function add(name: string, angle: string, evidence: string[], base: number, reason?: string): void {
    if (!isSpecific(name) || !evidence.length || findLeakedSourceToken(name, forbidden, sources)) return;
    if (avoid.some((other) => computeTitleSimilarity(name, other) >= 58)) return;
    if (avoid.some((other) => other.length <= 8 && (name.includes(other) || other.includes(name)))) return;
    // 优先跨梗概、世界设定与核心能力反复出现的概念，降低只在某一章出现的物品权重。
    const fields = [plot.logline, plot.goldenFinger, plot.worldRule];
    const breadth = fields.filter((field) => evidence.some((word) => field.includes(word))).length;
    const preferred = name.length >= 3 && name.length <= 6;
    const score = base + (preferred ? 7 : 0) + 3 * breadth - (breadth === 0 ? 24 : 0);
    pool.push({ name, angle, evidence, score, reason });
  }
  for (const craft of signatureCrafts(plot)) {
    add(craft.name, '主角身份', craft.evidence, 79, craft.reason);
  }
  for (const name of modelNames(options.proposals)) {
    if (!isSpecific(name) || /^(?:半枚|一颗|那个|这颗)|^(?:打破|逆天|称霸|拿下|搓出|解锁|获得|修复)/.test(name)) continue;
    const evidence = evidenceFor(name, text);
    const kind = terms.find((t) => t.word === name)?.kind;
    // 单一普通名词即使由模型推荐，也不应压过全书独有的名字。
    const weight = kind && name.length === 2 ? 72 : 86;
    add(name, kind ?? (evidence.length > 1 ? '意象组合' : '故事主线'), evidence, weight);
  }
  for (const term of terms) {
    add(term.word, term.kind, [term.word], (term.kind === '核心器物' ? 58 : term.kind === '主线' && term.word.length === 2 ? 38 : 53) + term.weight);
  }
  for (const pair of plotPairs(text)) {
    const score = text.includes(pair.join('')) ? 70 : 59;
    add(pair.join(''), '主线意象', pair, score);
  }

  const chosen: Candidate[] = [];
  const sorted = pool.sort((a, b) => b.score - a.score);
  // 先挑不同切口，再容许一个意象在组合名中复用一次。
  for (const reuse of [false, true]) {
    for (const idea of sorted) {
      if (chosen.length >= (options.count ?? 6)) break;
      if (chosen.some((other) => computeTitleSimilarity(idea.name, other.name) >= 58 ||
        idea.name.includes(other.name) || other.name.includes(idea.name))) continue;
      if (chosen.some((other) => idea.name.length >= 4 && other.name.length >= 4 &&
        (idea.name.slice(0, 2) === other.name.slice(0, 2) || idea.name.slice(-2) === other.name.slice(-2)))) continue;
      if (idea.evidence.some((word) => chosen.filter((c) => c.name.includes(word)).length >= (reuse ? 2 : 1))) continue;
      chosen.push(idea);
    }
  }
  const stamp = Date.now();
  return chosen.map(({ name, evidence, angle, score, reason }, i) => ({
    id: 'plot-' + stamp + '-' + i,
    title: '《' + name + '》',
    angle,
    hookScore: Math.min(99, score),
    reason: reason ?? evidence.map((word) => {
      const source = plot.logline.includes(word) ? '梗概' : plot.goldenFinger.includes(word) ? '能力设定'
        : plot.worldRule.includes(word) ? '世界设定' : '开篇细纲';
      return source + '中的「' + word + '」';
    }).join('与'),
  }));
}
