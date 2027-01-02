// 写完一章后查错：另开一个没参与写作的 AI，拿新写的正文和前文原文对，也和它自己前半章对，矛盾的地方逐处换掉。
import type { ChapterItem, CharacterCard, FactDoubt, LlmConfig, StoryLedger } from '../../../shared/types';
import { listSentences } from '../deAi/aiReport';
import type { NumberedSentence } from '../deAi/aiReport';
import { callLlmChat, extractJsonFromLlmResponse } from '../llmClient';
import { formatCharacterSummary } from './characters';
import { preferFastCliJsonConfig } from './deps';
import { recallPassages } from './recall';
import { formatStoryLedgerContext } from './storyLedger';
import { isRecord } from './textUtils';

/** 给查错的 AI 看前面几章的全文；更早的章节只翻出和这一章有关的段落 */
const PRIOR_CHAPTERS = 5;
const MAX_RECALL_CHARS = 10000;
const MAX_FIXES = 12;

export interface FactSource {
  readonly chapterNo: number;
  readonly priorChapters: readonly ChapterItem[];
  /** 续写时，这一章前面已经有的正文 */
  readonly existingText?: string;
  readonly characters: readonly CharacterCard[];
  readonly storyLedger?: StoryLedger;
}

export interface FactCheckResult {
  readonly text: string;
  readonly fixes: readonly FactFix[];
  /** 对不上，但不敢替作者改的 */
  readonly doubts: readonly FactDoubt[];
}

export interface FactFix {
  readonly from: string;
  readonly to: string;
  readonly why: string;
}

const bare = (text: string): string => text.replace(/[\s“”"'‘’「」『』【】，。！？；：、…—.,!?]/g, '');
/** 原话连同前后各一百来字；标点对不上找不到时只给原话 */
function around(text: string, quote: string): string {
  const at = text.indexOf(quote);
  return at < 0 ? quote : text.slice(Math.max(0, at - 120), at + quote.length + 120).replace(/\n+/g, ' ');
}
/** 出现两次以上就不知道该换哪一个，会改到别人头上 */
const appearsOnce = (text: string, part: string): boolean => text.split(part).length === 2;
const COUNT = /[\d一二两三四五六七八九十百千万]/;
const quotes = (text: string): string => text.replace(/[^“”「」"【】]/g, '');

function buildMaterial(source: FactSource, text: string): string {
  const written = source.priorChapters.filter((c) => c.chapterNo < source.chapterNo && c.content.trim());
  const earlier = recallPassages(written.slice(0, -PRIOR_CHAPTERS), text, MAX_RECALL_CHARS);
  // 重写或精修中间的章节时，账本实时状态与人物处境已记到后面去了，但世界观死规则始终有效
  const ledgerIsPrior =
    source.storyLedger !== undefined &&
    source.storyLedger.chapterEvents.length > 0 &&
    source.storyLedger.chapterEvents.every((e) => e.chapterNo < source.chapterNo);
  return [
    earlier ? `【更早章节里相关的段落】\n${earlier}` : '',
    ...written.slice(-PRIOR_CHAPTERS).map((c) => `【${c.title}】\n${c.content.trim()}`),
    source.existingText?.trim() ? `【本章前半】\n${source.existingText.trim()}` : '',
    formatStoryLedgerContext(source.storyLedger, source.chapterNo, text),
    source.characters.length > 0 ? formatCharacterSummary(source.characters, text, ledgerIsPrior) : '',
  ]
    .filter((block) => block.length > 0)
    .join('\n\n');
}

/** 界面上的说明，例如「松风上房 → 鹤鸣上房」 */
export const describeFix = (fix: FactFix): string => `${fix.from} → ${fix.to}`;

/** 找出并改掉和前文、和本章前面矛盾的词句：一个 AI 查错，每处都要有原话作证；另一个 AI 复核，拿不准的不改，留给作者看 */
export async function fixConflicts(
  config: LlmConfig,
  text: string,
  source: FactSource,
  signal?: AbortSignal,
): Promise<FactCheckResult> {
  const material = buildMaterial(source, text);
  if (!text.trim()) return { text, fixes: [], doubts: [] };
  const sentences = listSentences(text);
  const prompt = [
    '下面是一部连载小说刚写好的一章，可能还附有前文。找出这章里和前文对不上的词句，还有这章自己前后打架的词句，换成对得上的。两处打架时以先写的为准，只改后面那处。',
    '要查：人名、称呼、身份、关系；地名、房间、方位；左右手、伤势、境界；东西在谁手里、有几样、值多少；日子、时辰、年份、数目；谁知道什么、谁说过什么；死了走了的人又出现；新规、告示、契约说的是什么（管谁、罚谁、帮谁、哪天生效）；一件事说了只有谁能做到，后面别人却做到了。',
    '不算问题：前文没提过的新人新事（同一个行当可以有好几个人，同一类东西可以有好几件，名字不同就当作两个）、同一个人的另一种叫法、人物故意说谎或记错、过了一段时间自然会变的事、文笔好坏。每一条都要能从前文或这章更前面的句子里照抄一句相反的原话，抄不出或者拿不准就不要写。同一个错在好几句里都有，每句各列一条；一句里有几处也各列一条。',
    ...(material ? [`【前文与设定】\n${material}`] : []),
    `【新写的这章，每句前面有编号】\n${sentences.map((s, i) => `[${i + 1}] ${s.text}`).join('\n')}`,
    '只输出 JSON，没有就给空数组：{"conflicts":[{"n":句子编号,"before":"前文或这章更前面相反的原话，照抄一句","why":"哪里对不上，不超过30字","from":"这句里要换掉的词句，照抄，越短越好，但在这句里只能出现一次；重复的就连着旁边几个字一起抄，比如「她把铁镇纸」","to":"换成什么，放回原句要通顺"}]}',
  ].join('\n\n');
  const ask = async (system: string, user: string, maxTokens: number): Promise<unknown> =>
    extractJsonFromLlmResponse(
      await callLlmChat(
        { ...preferFastCliJsonConfig(config), cliEffort: 'low' },
        [{ role: 'system', content: `${system}只输出一个 JSON 对象，不要任何解释。` }, { role: 'user', content: user }],
        maxTokens,
        signal,
      ),
    );
  const reply = await ask('你是网文出版社的校对，专查前后矛盾。', prompt, 3200);

  if (!isRecord(reply) || !Array.isArray(reply.conflicts)) {
    throw new Error('核对结果缺少冲突列表，不能判定通过');
  }
  const evidence = bare(material);
  const found: (FactFix & { readonly sentence: NumberedSentence; readonly before: string })[] = [];
  for (const item of reply.conflicts) {
    if (!isRecord(item) || found.length >= MAX_FIXES) continue;
    const [before, from, to, why] = [item.before, item.from, item.to, item.why].map((v) => (typeof v === 'string' ? v.trim() : ''));
    const sentence = sentences[Number(item.n) - 1];
    // 本章自己的话也能作证，但只认写在这一句前面的
    const earlier = (): string => bare(sentences.slice(0, Number(item.n) - 1).map((s) => s.text).join(''));
    const proven = bare(before).length >= 4 && (evidence.includes(bare(before)) || earlier().includes(bare(before)));
    if (!sentence || !proven || !from || !to || from === to || !appearsOnce(sentence.text, from)) continue;
    if (to.includes('\n') || to.length > from.length + 30 || quotes(to) !== quotes(from)) continue;
    found.push({ sentence, before, from, to, why });
  }
  if (found.length === 0) return { text, fixes: [], doubts: [] };

  // 查错的人容易把两个人、两样东西当成一个；换个人只看两边原文，把冤枉的和不能乱改的挑出来
  const lines = text.split('\n');
  const verdict = await ask(
    '你是复核员。校对说新章里有一处和先写的内容矛盾，你来判断是不是冤枉。',
    [
      [
        '逐条判断，分三类：',
        '- 冤枉：先写的和后写的能同时成立。说的可能是两个人、两件东西、两个时间，或者只是说法不同、感受不同、情况后来变了。这类不用写出来。',
        '- fix：明明是同一个人同一件事，两边不可能都对，而且照校对说的换掉以后，句子通顺、剧情照样说得通。同一个错的几条要判得一样。',
        '- ask：对不上，可是单凭这两段断不了该信哪边，或者照校对说的换掉会弄坏剧情。这类留给作者自己定。',
      ].join('\n'),
      found
        .map((f, i) => `【${i + 1}】\n先写的：${around(material.includes(f.before) ? material : text, f.before)}\n后写的：${around(text, f.sentence.text)}\n校对的说法：${f.why}；想把「${f.from}」换成「${f.to}」`)
        .join('\n\n'),
      '只输出 JSON：{"fix":[编号],"ask":[编号]}',
    ].join('\n\n'),
    800,
  );
  // 允许模型省略空分类。只采纳有证据且编号有效的意见，忽略夹带的无效编号。
  if (!isRecord(verdict) || (verdict.fix === undefined && verdict.ask === undefined)) {
    throw new Error('复核结果不完整，原文保留待核');
  }
  const numbersOf = (list: unknown): ReadonlySet<number> => {
    if (list === undefined) return new Set();
    if (!Array.isArray(list)) throw new Error('复核分类不是列表，原文保留待核');
    const ids = list.filter((id) => typeof id === 'number' || typeof id === 'string')
      .map(Number).filter((id) => Number.isInteger(id) && id >= 1 && id <= found.length);
    if (list.length && !ids.length) throw new Error('复核编号均无效，原文保留待核');
    return new Set(ids);
  };
  const toFix = [...numbersOf(verdict.fix)];
  // 本章自己写的两个数打架，先写的那个未必对：后文常按后一个数算账，照先写的改会错得更多，留给作者定
  const ownCount = toFix.filter((n) => found[n - 1] && COUNT.test(found[n - 1].from) && !evidence.includes(bare(found[n - 1].before)));
  const unsure = new Set([...numbersOf(verdict.ask), ...ownCount]);
  const real = new Set(toFix.filter((n) => !unsure.has(n)));
  const fixes: FactFix[] = [];
  // 同一句可能要改几处：记住改到一半的样子，后面的只在这句里找，不碰同段别的句子
  const current = new Map<NumberedSentence, string>();
  found.forEach(({ sentence, from, to, why }, i) => {
    const now = current.get(sentence) ?? sentence.text;
    if (!real.has(i + 1) || !appearsOnce(now, from)) return;
    const next = now.replace(from, () => to);
    current.set(sentence, next);
    lines[sentence.line] = lines[sentence.line].replace(now, () => next);
    fixes.push({ from, to, why });
  });
  // 同一句只提醒一次
  const doubts = new Map<NumberedSentence, FactDoubt>();
  found.forEach(({ sentence, why }, i) => {
    if (unsure.has(i + 1) && !real.has(i + 1)) doubts.set(sentence, { quote: current.get(sentence) ?? sentence.text, why });
  });
  return { text: lines.join('\n'), fixes, doubts: [...doubts.values()] };
}
