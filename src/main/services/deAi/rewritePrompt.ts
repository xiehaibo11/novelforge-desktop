// 去 AI 味改写的提示词：只把 AI 点名的段落交出去改，前后文只供参考。
import type { DeAiGenreProfile, DeAiIntensity, DeAiOptions } from '../../../shared/types';
import { countChars } from '../writer/textUtils';

export interface RewriteTarget {
  /** 在正文里是第几行（从 0 开始） */
  readonly line: number;
  readonly text: string;
  /** 这一段要改什么 */
  readonly notes: readonly string[];
}

const INTENSITY_GUIDE: Record<DeAiIntensity, string> = {
  light: '轻度：只换掉点名的词和句子，其余字句照抄。',
  medium: '标准：点名的句子重写到自然为止，同段没点名的句子尽量照抄。',
  hardcore: '硬核：整段可以重写，动作更具体、说话更口语，但情节、信息和台词意思不变。',
};

const GENRE_GUIDE: Record<DeAiGenreProfile, string> = {
  general: '通用热门网文语感，紧凑自然、多微动作少旁白总结。',
  comedy: '轻喜剧风格，保留原文已有的笑点与吐槽，只把节奏修得更利落，不新增梗。',
  xuanhuan: '玄幻修仙风格，剔除书面八股与空洞威压套话，强化凌厉出招与具体异象画面。',
  urban: '都市爽文风格，贴近现代口语、对话利落干脆、打脸反差直给。',
  suspense: '悬疑惊悚风格，克制渲染，靠冷冽感官细节制造压迫感，避免轻浮网络段子。',
  romance: '言情甜虐风格，去油腻霸总套话，通过微妙动作与克制机锋对白制造拉扯感。',
};

export const REWRITE_SYSTEM =
  '你是番茄小说的资深编辑，专门把像 AI 写的段落改得像真人作者写的。只输出要求改写的段落，不要解释、标题或代码块。';

export function buildRewritePrompt(
  lines: readonly string[],
  batch: readonly RewriteTarget[],
  options: DeAiOptions,
  banned: readonly string[],
  skillBlock: string,
): string {
  const first = Math.max(0, batch[0].line - 6);
  const context = lines.slice(first, batch[batch.length - 1].line + 7).filter((l) => l.trim().length > 0).join('\n');
  return [
    `改写幅度：${INTENSITY_GUIDE[options.intensity]}`,
    `题材语感：${GENRE_GUIDE[options.genreProfile ?? 'general']}`,
    [
      '规则：',
      '- 不加剧情、设定、人物、梗，也不丢信息，功法、规则、线索的交代不能删；事件和原文一致。台词换说法时，不许编出原文没有的理由、条件或威胁，还要接得上后面人物的回话。',
      '- 全章最后一两句是勾人看下一章的钩子，改完必须更勾人；做不到就原样输出。',
      '- 不许只动标点，不许把一句完整的话切成几截；原文本来就被切断的句子，接回通顺的一句。',
      '- 别拿一句套话换另一句套话，也别添新比喻；清除翻译腔、给普通词乱加的讽刺引号和段尾装深沉总结，能删就删，能写成具体动作和白话就写动作。',
      '- 一个名词前面最多留一个修饰词，多数名词不留；只为凑气氛的气味、光线、声响描写直接删，后文用得上的东西才留它的样子。删了以后这段可以比原来短。',
      options.preserveDialogue
        ? `- 引号里的台词${options.proofread ? '只改点名的错字漏字，其余' : ''}一字不动，${options.proofread ? '' : '点名点到台词也不改，'}只改引号外面的叙述；引号数量和原文一样。`
        : '- 台词可以改得更口语，意思不变；引号数量和原文一样。',
      options.proofread ? '- 只是错字病句的，改对就行，同段别的字照抄；说啰嗦了的可以删短。' : '',
      '- 一段还是一段，不拆段不并段，字数和原段相近或更短。',
      '- 人名、地名、招式、器物、境界和识海、经脉这类设定词一律照用，不换成别的叫法。',
      banned.length > 0 ? `- 这些说法不许出现（里面的设定词除外）：${banned.join('、')}` : '',
    ]
      .filter((l) => l.length > 0)
      .join('\n'),
    skillBlock,
    `前后文（只供参考，不要输出）：\n${context}`,
    `要改的段落：\n${batch
      .map((t) => `[[${t.line + 1}]]（${countChars(t.text)} 字）\n${t.text.trim()}\n要改：${t.notes.join('；')}`)
      .join('\n\n')}`,
    '逐段输出改好的正文，每段前面单独一行写它的编号，格式：\n[[编号]]\n改好的段落',
  ]
    .filter((block) => block.length > 0)
    .join('\n\n');
}

/** 按 [[编号]] 拆出每段改稿；没有编号的内容不要，一段都没有就抛错让上层重试 */
export function parseRewrites(reply: string): Map<number, string> {
  const pieces = reply.split(/^\s*\[\[(\d+)\]\][^\S\n]*/m);
  const found = new Map<number, string>();
  for (let i = 1; i + 1 < pieces.length; i += 2) {
    found.set(Number(pieces[i]) - 1, pieces[i + 1].replace(/```/g, '').replace(/\s*\n\s*/g, '').trim());
  }
  if (found.size === 0) throw new Error('AI 没有按要求返回改稿，请重试一次，原文没有改动');
  return found;
}
