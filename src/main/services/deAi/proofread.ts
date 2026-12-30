// 一键精修的校改：让 AI 找出错字病句，和不符合番茄作家课堂的写法。不参与 AI 味打分。
import type { LlmConfig } from '../../../shared/types';
import { extractJsonFromLlmResponse } from '../llmClient';
import { preferFastCliJsonConfig } from '../writer/deps';
import { isRecord } from '../writer/textUtils';
import type { NumberedSentence } from './aiReport';
import { askAi, askByPart } from './detectByAi';

const MAX_TOKENS = 3200;

const PROOFREAD_SYSTEM =
  '你是番茄小说的责任编辑，替作者做发布前的最后一遍校改。只输出一个 JSON 对象，不要任何解释。';

const PROOFREAD_GUIDE = `只挑下面这些问题：
- 错误：错别字、漏字多字、病句、指代不清、人名称呼写错、同一章里数字方位物件前后对不上
- 难读：一句话超过五十字、绕来绕去，手机上读着费劲
- 注水：同一件事、同一处景物说了两遍，或者解释读者已经看懂的事
- 平淡：该有画面的地方只交代了结果；关键动作一笔带过
- 收尾：全章最后一两句没有让人想点开下一章的东西。改法只能用本章已有的人和事，不加新事件

不要点名：通顺的句子、作者有意用的短句和口语、人物说话的习惯。只是换个说法、谈不上更好的也不算。引号里的台词只查错字漏字。拿不准就不点名。`;

/** 返回「第几行 → 要改什么」 */
export async function proofread(
  config: LlmConfig,
  sentences: readonly NumberedSentence[],
  skillBlock: string,
): Promise<ReadonlyMap<number, readonly string[]>> {
  const found = await askByPart(sentences, async (numbered, isLast) => {
    const prompt = [
      '下面是一章网文，每句前面有编号。找出发布前该改的句子。',
      `${PROOFREAD_GUIDE}${isLast ? '' : '\n这不是全章的结尾，不用查收尾。'}`,
      skillBlock,
      `正文：\n${numbered}`,
      '只输出这个格式的 JSON，最多 20 条，先列最该改的，没有就给空数组：\n{"slips":[{"n":句子编号,"reason":"什么问题，不超过20字","fix":"怎么改，不超过40字"}]}',
    ].join('\n\n');
    return askAi(
      { ...preferFastCliJsonConfig(config), cliEffort: 'low' },
      { system: PROOFREAD_SYSTEM, user: prompt },
      MAX_TOKENS,
      (reply) => parseSlips(extractJsonFromLlmResponse(reply)),
    );
  });
  const notes = new Map<number, string[]>();
  for (const { n, note } of found.flat()) {
    const sentence = sentences[n - 1];
    if (sentence) notes.set(sentence.line, [...(notes.get(sentence.line) ?? []), `「${sentence.text}」${note}`]);
  }
  return notes;
}

function parseSlips(raw: unknown): { n: number; note: string }[] {
  if (!isRecord(raw) || !Array.isArray(raw.slips)) throw new Error('AI 没有按要求给出校改意见，请重试一次');
  return raw.slips.filter(isRecord).flatMap((slip) => {
    const reason = typeof slip.reason === 'string' ? slip.reason.trim() : '';
    const fix = typeof slip.fix === 'string' ? slip.fix.trim() : '';
    return reason || fix ? [{ n: Number(slip.n), note: `${reason}${fix ? `，建议：${fix}` : ''}` }] : [];
  });
}
