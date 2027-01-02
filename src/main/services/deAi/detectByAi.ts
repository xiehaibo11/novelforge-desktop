// 用大模型检测 AI 味：正文逐句编号交给 AI，由它点名、打分。
import type { AiDetectionReport, LlmConfig } from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, requireLlm } from '../llmClient';
import { preferFastCliJsonConfig } from '../writer/deps';
import { countChars } from '../writer/textUtils';
import { buildReport, listSentences, mergeVerdicts, parseVerdict } from './aiReport';
import type { AiVerdict, NumberedSentence } from './aiReport';
import { runInThrees } from './textUtils';

/** 一次最多给 AI 看这么多字；一章四五千字一次看完，更长的稿子分几次 */
const MAX_CHARS_PER_CALL = 8000;
const MAX_TOKENS = 3200;

const JUDGE_SYSTEM =
  '你是番茄小说的资深审稿编辑，一眼能看出哪些句子像 AI 写的，也不会冤枉写得好的句子。只输出一个 JSON 对象，不要任何解释。';

const AI_FLAVOR_GUIDE = `整章评分 score（0～100，越高越像 AI 写的）：0～34 读着像真人作者；35～64 有不少地方露出 AI 腔；65～100 通篇 AI 腔。按整章读感打分，个别句子有问题不要打高分。

算 AI 味的写法：
- 模板套话：眼神中闪过一丝、倒吸一口凉气、嘴角勾起一抹、空气仿佛凝固、整个人如遭雷击这一类，换到哪本书都能用的句子
- 单章反复刷同一招牌小动作（如反复指节敲案、没抬头、顿了半拍、深吸一口气、指甲掐进掌心流血）
- 欧化翻译腔：某种难以言喻的、以一种……的方式、这让他不禁、顺着脊背爬上、像一记无声的耳光、带着一丝……这类翻译腔
- 给普通词乱加引号表讽刺或强调，如所谓的“规矩”、他口中的“诚意”
- 直接播报情绪或心理，没有落到动作、声音、物件上
- 段尾或幕尾总结、升华、讲道理，或装深沉短句收尾（如“他没有回头。”“棋局才刚开始。”“这一刻一切都变了。”）
- “不是……而是……”“与其说……不如说……”这类对称句，破折号插播，三连排比
- 挨着的几句用同一个开头或同一种句式
- 猛地、死死、骤然、瞬间、缓缓、微微、一丝堆在一起
- 一个名词前面叠着两三个修饰词（如“沉重厚实的榆木赌桌”“没点火的乌木旱烟袋”），或者一段里几乎每个名词都带修饰
- 拿气味、光线、声响、天气凑字数的描写，删掉也不影响读者看懂发生了什么
- 整段在介绍设定、规矩、来历，没有人在做事说话
- 比喻空泛或一句接一句地打比方（连续如同/仿佛/宛如）
- 网上用烂的名句

不算 AI 味，不要点名：动作具体、口语自然的句子；句子长短和逗号句号的用法；人名、招式、系统面板这类设定；人物的口头禅。拿不准就不点名。`;

const REPLY_FORMAT = `{"score":整章评分,"rhythm":句子长短起伏(高=自然),"cliche":套话密度(高=套话多),"preachy":说教总结(高=说教多),"action":动作画面(高=具体),"colloquial":口语感(高=自然),"flags":["整章最主要的问题，一条不超过30字，最多4条，没有就空着"],"issues":[{"n":句子编号,"score":35～100,"words":["原句里有问题的词，照抄"],"reason":"为什么像AI，不超过20字","fix":"怎么改，不超过40字"}]}`;

export function resolveDeAiLlmConfig(config: LlmConfig): LlmConfig {
  const override = config.deAiModel?.trim();
  return override ? { ...config, model: override } : config;
}

export { requireLlm };

/** 问一次 AI；回复是空的或看不懂时再问一次 */
export async function askAi<T>(
  config: LlmConfig,
  messages: { readonly system: string; readonly user: string },
  maxTokens: number,
  parse: (reply: string) => T,
): Promise<T> {
  const ask = async (): Promise<string> =>
    callLlmChat(config, [{ role: 'system', content: messages.system }, { role: 'user', content: messages.user }], maxTokens);
  try {
    return parse(await ask());
  } catch (err: unknown) {
    if (!(err instanceof Error) || !/JSON|没有按要求|内容为空/.test(err.message)) throw err;
    const again = await ask();
    try {
      return parse(again);
    } catch {
      throw new Error('AI 两次都没有按要求回答，请再试一次，原文没有改动');
    }
  }
}

/** 长稿分几次问 AI；numbered 是带全文编号的句子 */
export async function askByPart<T>(
  sentences: readonly NumberedSentence[],
  ask: (numbered: string, isLast: boolean, items: readonly NumberedSentence[], chars: number) => Promise<T>,
): Promise<T[]> {
  const parts: { from: number; items: NumberedSentence[]; chars: number }[] = [];
  sentences.forEach((sentence, index) => {
    const size = countChars(sentence.text);
    const last = parts.at(-1);
    if (last && last.chars + size <= MAX_CHARS_PER_CALL) {
      last.items.push(sentence);
      last.chars += size;
    } else {
      parts.push({ from: index, items: [sentence], chars: size });
    }
  });
  return runInThrees(parts, (part) =>
    ask(part.items.map((s, i) => `[${part.from + i + 1}] ${s.text}`).join('\n'), part === parts.at(-1), part.items, part.chars),
  );
}

/** 让 AI 逐句点名并打分；extraFor 给每一段稿子附加说明（复查改稿时用） */
export async function judgeSentences(
  config: LlmConfig,
  sentences: readonly NumberedSentence[],
  extraFor: (part: readonly NumberedSentence[]) => readonly string[] = () => [],
): Promise<AiVerdict> {
  requireLlm(config);
  const verdicts = await askByPart(sentences, async (numbered, _isLast, items, chars) => {
    const prompt = [
      '下面是一章网文，每句前面有编号。找出真正像 AI 写的句子，并给整章打分。',
      AI_FLAVOR_GUIDE,
      `正文：\n${numbered}`,
      ...extraFor(items),
      `只输出这个格式的 JSON，issues 最多 25 条，只列该改的句子，没有就给空数组：\n${REPLY_FORMAT}`,
    ].join('\n\n');
    const verdict = await askAi(
      { ...preferFastCliJsonConfig(config), cliEffort: 'low' },
      { system: JUDGE_SYSTEM, user: prompt },
      MAX_TOKENS,
      (reply) => parseVerdict(extractJsonFromLlmResponse(reply), sentences),
    );
    return { verdict, chars };
  });
  return mergeVerdicts(verdicts);
}

export async function detectByAi(
  config: LlmConfig,
  text: string,
  customCliches: readonly string[],
): Promise<AiDetectionReport> {
  const sentences = listSentences(text);
  return buildReport(text, sentences, await judgeSentences(config, sentences), customCliches);
}
