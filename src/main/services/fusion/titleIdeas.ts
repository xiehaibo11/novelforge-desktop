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

interface ModelProposal {
  readonly name: string;
  readonly angle?: string;
  readonly hook?: string;
}

/** 偷懒套壳后缀（XX录/XX图/XX志/XX纪/XX印）：整组候选最多只放 1 个，彻底杜绝 AI 批量水名 */
const LAZY_CATALOG_SUFFIX = /[录图志纪印谱典册]$/u;

/** 经典国漫 / IP 品牌语义框架词（允许搭配真实剧情锚点构筑有画面、有冲突、有人物感的书名，同时阻断「太空船」「旅店」等无关外来词） */
const IP_COMPLEMENT_WORDS =
  /^(?:之上|之下|之外|彼岸|尽头|深处|纪元|终焉|长夜|永夜|人间|天穹|苍穹|星河|无尽|破晓|黎明|黄昏|余烬|归途|孤舟|异世|诡域|神域|凡尘|九重|万古|千年|逆命|问鼎|归来|不熄|不朽|无上|行者|守夜人|执剑人|执炉人|掌灯人|打更人|摆渡人|破局者|逆行者|问剑人|镇守人|裁决者|代行者|逆潮者|镇潮人|掌潮人|之主|之王|之尊|之剑|之刃|之环|之眼|之门|之火|之影|之歌|之书|之人|道诡|诡秘|宿命|凡骨|凡人|孤勇|寒门|异仙|戏神|序列|潮起|潮涌|潮生|潮噬|潮落|破潮|逆潮|镇潮|焚潮|执潮|掌潮|斩雾|破渊|镇渊|焚渊|诡录|异志|传|记|行|者|人|客|师|尊|主|仙|神|司|狱|劫|道|剑|刀|刃|锋|火|烬|渊|域|城|阁|楼|门|起|破|斩|镇|逆|焚|执|御|牧|守|问|踏|葬|渡|铸|炼|赊|补|拾|噬|之|无|不|长|永|九|万|千|孤|独|寒|赤|玄|苍|青|墨|白|黑|血|骨|魂|命|天|地|世|界|生|死|归|来|开|灭|沉|浮|照|影|光|暗|夜|明|晓|暮|风|云|雷|霜|雪|雨|雾|潮|海|山|川|星|月|尘|炉|鼎|碑|符|阵|契|令|灯|烛|舟|桥|关|亭|殿|宫|陵|墟|梦|戏|诡|异|灵|魔|妖|圣|帝|王|皇|将|侯|相|侠|匠)+$/u;

const HYPE_BUZZWORDS = /营销|爆款|高点击|吸量|流量|爽点拉满|双杀|点击率|神作|必火|爆红/;

function isCleanIpComplement(part: string, text: string): boolean {
  if (!part) return true;
  if (IP_COMPLEMENT_WORDS.test(part)) return true;
  // 补语中的每一个实字若都来自故事正文或经典动词/意象，也放行（如「潮起」「凡骨镇」）
  const chars = Array.from(part);
  return chars.every((ch) => text.includes(ch) || IP_COMPLEMENT_WORDS.test(ch));
}

// 严格核验剧情锚点：禁止凭空捏造无关外来词（如「焚天雷」「灰雾太空船」），
// 同时放行以真实 2–4 字剧情锚点 + 经典国漫/IP 冲突、身份或画面框架构筑的高营养书名（如《墨渊之上》《潮起墨渊》《凡骨镇墨渊》《墨渊行者》）。
function evidenceFor(name: string, text: string): string[] {
  if (text.includes(name)) return [name];
  for (let i = 2; i <= name.length - 2; i++) {
    const a = name.slice(0, i);
    const b = name.slice(i).replace(/^[之的与]/, '');
    if (isSpecific(a) && isSpecific(b) && text.includes(a) && text.includes(b)) return [a, b];
  }
  for (let len = Math.min(4, name.length - 1); len >= 2; len -= 1) {
    for (let start = 0; start <= name.length - len; start += 1) {
      const anchor = name.slice(start, start + len);
      if (!isSpecific(anchor) || !text.includes(anchor)) continue;
      const before = name.slice(0, start);
      const after = name.slice(start + len);
      if (isCleanIpComplement(before, text) && isCleanIpComplement(after, text)) {
        return [anchor];
      }
    }
  }
  return [];
}

function cleanModelAngle(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const s = raw.trim().slice(0, 12);
  if (!s || HYPE_BUZZWORDS.test(s)) return undefined;
  return s;
}

function cleanModelHook(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const s = raw.trim().slice(0, 64);
  if (s.length < 6 || HYPE_BUZZWORDS.test(s)) return undefined;
  return s;
}

function modelProposals(raw: unknown): ModelProposal[] {
  const list =
    raw && typeof raw === 'object'
      ? 'candidates' in raw
        ? raw.candidates
        : 'titles' in raw
          ? raw.titles
          : raw
      : raw;
  if (!Array.isArray(list)) return [];
  return list.slice(0, 24).flatMap((item: unknown) => {
    if (typeof item === 'string') return [{ name: bookTitleBody(item) }];
    if (item && typeof item === 'object' && 'title' in item && typeof item.title === 'string') {
      const rec = item as Record<string, unknown>;
      return [
        {
          name: bookTitleBody(item.title),
          angle: cleanModelAngle(rec.angle),
          hook: cleanModelHook(rec.hook ?? rec.reason),
        },
      ];
    }
    return [];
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
    // 优先 4–6 字高营养 IP 书名与跨梗概/世界观/能力反复出现的概念；压低裸 2 字设定词与偷懒「XX录/图/印」套壳
    const fields = [plot.logline, plot.goldenFinger, plot.worldRule, plot.protagonistCard ?? ''];
    const breadth = fields.filter((field) => evidence.some((word) => field.includes(word))).length;
    const lenBonus = name.length >= 4 && name.length <= 6 ? 12 : name.length === 3 ? 6 : name.length === 2 ? -8 : 2;
    const lazyPenalty = name.length === 3 && LAZY_CATALOG_SUFFIX.test(name) ? -12 : 0;
    const score = base + lenBonus + lazyPenalty + 3 * breadth - (breadth === 0 ? 24 : 0);
    pool.push({ name, angle, evidence, score, reason });
  }
  for (const craft of signatureCrafts(plot)) {
    add(craft.name, '主角身份', craft.evidence, 82, craft.reason);
  }
  for (const prop of modelProposals(options.proposals)) {
    const { name } = prop;
    if (!isSpecific(name) || /^(?:半枚|一颗|那个|这颗)|^(?:打破|逆天|称霸|拿下|搓出|解锁|获得|修复)/.test(name)) continue;
    const evidence = evidenceFor(name, text);
    const kind = terms.find((t) => t.word === name)?.kind;
    // 有实质剧情切口与画面的 4–6 字 AI 创意 IP 名排在最前；裸 2 字词仅作保底
    const hasRichIdea = Boolean(prop.hook) || (name.length >= 4 && !text.includes(name));
    const weight = kind && name.length === 2 ? 68 : hasRichIdea ? 92 : 84;
    const angle = prop.angle ?? kind ?? (evidence.length > 1 ? 'IP 意象组合' : 'IP 品牌短名');
    add(name, angle, evidence, weight, prop.hook);
  }
  for (const term of terms) {
    const barePenalty = term.word.length === 2 ? -10 : 0;
    add(
      term.word,
      term.kind,
      [term.word],
      (term.kind === '核心器物' ? 58 : term.kind === '主线' && term.word.length === 2 ? 36 : 50) + term.weight + barePenalty,
    );
  }
  for (const pair of plotPairs(text)) {
    const score = text.includes(pair.join('')) ? 70 : 62;
    add(pair.join(''), '主线意象', pair, score);
  }

  const chosen: Candidate[] = [];
  const sorted = pool.sort((a, b) => b.score - a.score);
  const pickFrom = (candidates: readonly Candidate[], reuse: boolean): void => {
    for (const idea of candidates) {
      if (chosen.length >= (options.count ?? 6)) break;
      if (
        idea.name.length === 3 &&
        LAZY_CATALOG_SUFFIX.test(idea.name) &&
        chosen.some((c) => c.name.length === 3 && LAZY_CATALOG_SUFFIX.test(c.name))
      ) {
        continue;
      }
      if (chosen.some((other) => computeTitleSimilarity(idea.name, other.name) >= 58 ||
        idea.name.includes(other.name) || other.name.includes(idea.name))) continue;
      if (chosen.some((other) => idea.name.length >= 4 && other.name.length >= 4 &&
        (idea.name.slice(0, 2) === other.name.slice(0, 2) || idea.name.slice(-2) === other.name.slice(-2)))) continue;
      if (idea.evidence.some((word) => chosen.filter((c) => c.name.includes(word)).length >= (reuse ? 2 : 1))) continue;
      chosen.push(idea);
    }
  };
  // 先从高营养 IP 候选（AI 创意书名 / 人物身份 / 核心器物）里按多角度挑选，避免裸 2 字词先抢占前排
  const primary = sorted.filter((c) => c.score >= 82);
  const fallback = sorted.filter((c) => c.score < 82);
  pickFrom(primary, false);
  pickFrom(primary, true);
  pickFrom(fallback, false);
  pickFrom(fallback, true);
  chosen.sort((a, b) => b.score - a.score);
  const stamp = Date.now();
  return chosen.map(({ name, evidence, angle, score, reason }, i) => ({
    id: 'plot-' + stamp + '-' + i,
    title: '《' + name + '》',
    angle,
    hookScore: Math.min(99, score),
    reason: reason ?? (evidence.length === 1 && evidence[0] !== name
      ? (() => {
          const word = evidence[0];
          const source = plot.logline.includes(word) ? '梗概' : plot.goldenFinger.includes(word) ? '能力设定'
            : plot.worldRule.includes(word) ? '世界设定' : '开篇细纲';
          return `围绕${source}核心意象「${word}」凝练的 IP 品牌名`;
        })()
      : evidence.map((word) => {
          const source = plot.logline.includes(word) ? '梗概' : plot.goldenFinger.includes(word) ? '能力设定'
            : plot.worldRule.includes(word) ? '世界设定' : '开篇细纲';
          return source + '中的「' + word + '」';
        }).join('与')),
  }));
}
