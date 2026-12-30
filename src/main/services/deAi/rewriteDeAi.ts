// 一键去 AI 味：AI 点名 → 只改点名的段落 → AI 拿原文比一遍，没变好的留原文。
import { CHAPTER_MIN_CHARS } from '../../../shared/constants';
import type { AiDetectionReport, DeAiDiffLine, DeAiOptions, DeAiResult, LlmConfig } from '../../../shared/types';
import { buildWriterSkillBlock } from '../writer/skillBlock';
import { countChars } from '../writer/textUtils';
import { buildReport, listSentences } from './aiReport';
import type { SentenceFinding } from './aiReport';
import { askAi, judgeSentences, requireLlm } from './detectByAi';
import { proofread } from './proofread';
import { buildRewritePrompt, parseRewrites, REWRITE_SYSTEM } from './rewritePrompt';
import type { RewriteTarget } from './rewritePrompt';
import { computeWordCountDeltaPct, normalizeCustomCliches, runInThrees, trimHalfWidthSpace } from './textUtils';

/** 一次交给 AI 改的字数上限 */
const BATCH_CHARS = 2400;

export interface RewriteDeAiDeps {
  readonly getLlmConfig: () => Promise<LlmConfig>;
  readonly detect: (text: string, customCliches: readonly string[]) => Promise<AiDetectionReport>;
}

const countQuotes = (text: string): number => (text.match(/[“”"「」]/g) ?? []).length;
/** 去掉逗号句号一类标点再比，看得出是不是只动了标点；破折号不算，删破折号是真改动 */
const bareText = (text: string): string => text.replace(/[\s，。！？；、：,.!?;:]/g, '');

/** 挑出要改的段落：AI 点名的句子、作者的违禁词、全书用滥的说法、校改意见 */
function pickTargets(
  lines: readonly string[],
  report: AiDetectionReport,
  options: DeAiOptions,
  slips: ReadonlyMap<number, readonly string[]>,
): RewriteTarget[] {
  const minScore = options.intensity === 'light' ? 65 : 35;
  const notes = new Map<number, string[]>([...slips].map(([line, list]) => [line, [...list]]));
  const add = (line: number, note: string): void => void notes.set(line, [...(notes.get(line) ?? []), note]);
  listSentences(lines.join('\n')).forEach(({ line, text }, index) => {
    const issue = report.sentences[index];
    if (!issue || issue.riskScore < minScore) return;
    add(line, `「${text}」${issue.reasons.join('、')}${issue.suggestion ? `，建议：${issue.suggestion}` : ''}`);
  });
  lines.forEach((line, index) => {
    const overused = (options.overusedPhrases ?? []).filter((p) => line.includes(p));
    if (overused.length > 0) add(index, `「${overused.join('」「')}」全书用滥了，换成贴合当下场景的新说法；是设定词就别动`);
  });
  return [...notes].sort(([a], [b]) => a - b).map(([line, list]) => ({ line, text: lines[line], notes: list }));
}

function groupBatches(targets: readonly RewriteTarget[]): RewriteTarget[][] {
  const batches: RewriteTarget[][] = [];
  let chars = 0;
  for (const target of targets) {
    if (batches.length === 0 || chars + target.text.length > BATCH_CHARS) {
      batches.push([]);
      chars = 0;
    }
    batches[batches.length - 1].push(target);
    chars += target.text.length;
  }
  return batches;
}

const QUOTED = /“[^”]*”|「[^」]*」|"[^"]*"/g;

/** 只差一两个字，当作改错字 */
function isTypoFix(before: string, now: string): boolean {
  const max = Math.max(before.length, now.length);
  let head = 0;
  while (head < max && before[head] === now[head]) head += 1;
  let tail = 0;
  while (tail < max - head && before.at(-1 - tail) === now.at(-1 - tail)) tail += 1;
  return max - head - tail <= 2;
}

/** 保留对话时，把改稿里的台词逐句换回原话；台词里有作者不要的说法，或校改时改了错字，才用改过的 */
function restoreDialogue(original: string, revised: string, banned: readonly string[], proofread: boolean): string {
  const spoken = original.match(QUOTED) ?? [];
  if (spoken.length !== (revised.match(QUOTED) ?? []).length) return revised;
  let index = 0;
  return revised.replace(QUOTED, (now) => {
    const before = spoken[index++];
    return banned.some((w) => before.includes(w)) || (proofread && isTypoFix(before, now)) ? now : before;
  });
}

/** 明显不能用的改稿直接不要：空的、只动标点、丢了引号、长短差太多 */
function isUsable(original: string, revised: string | undefined): revised is string {
  if (!revised || bareText(revised) === bareText(original)) return false;
  const before = countChars(original);
  const after = countChars(revised);
  return countQuotes(revised) === countQuotes(original) && after >= before * 0.4 && after <= before * 1.6 + 20;
}

export async function rewriteDeAiText(deps: RewriteDeAiDeps, text: string, options: DeAiOptions): Promise<DeAiResult> {
  const originalText = trimHalfWidthSpace(text.replace(/\r\n/g, '\n'));
  const config = await deps.getLlmConfig();
  requireLlm(config);
  const customCliches = normalizeCustomCliches(options.customCliches);
  const overused = options.overusedPhrases ?? [];
  const banned = [...customCliches, ...overused];
  const lines = originalText.split('\n');
  const skillBlock = buildWriterSkillBlock({ styles: options.styleTags, writerSkillIds: options.writerSkillIds }, 'polish', 0);
  const [beforeReport, slips] = await Promise.all([
    deps.detect(originalText, customCliches),
    options.proofread ? proofread(config, listSentences(originalText), skillBlock) : new Map<number, string[]>(),
  ]);
  const targets = pickTargets(lines, beforeReport, options, slips);

  const replies = await runInThrees(groupBatches(targets), (batch) =>
    askAi(
      { ...config, cliEffort: 'medium' },
      { system: REWRITE_SYSTEM, user: buildRewritePrompt(lines, batch, options, banned, skillBlock) },
      // 中文约 1.85 token/字
      Math.min(8000, Math.round(batch.reduce((sum, t) => sum + t.text.length, 0) * 2.2) + 800),
      parseRewrites,
    ),
  );
  const drafts = new Map(replies.flatMap((reply) => [...reply]));
  const revised = new Map<number, string>();
  for (const { line, text: original } of targets) {
    const reply = drafts.get(line);
    const draft = reply && options.preserveDialogue ? restoreDialogue(original, reply, banned, options.proofread === true) : reply;
    const indent = /^\s*/.exec(original)?.[0] ?? '';
    if (isUsable(original, draft)) revised.set(line, `${indent}${draft}`);
  }
  const render = (): string => lines.map((line, i) => revised.get(i) ?? line).join('\n');

  let afterReport = beforeReport;
  if (revised.size > 0) {
    const draftSentences = listSentences(render());
    const verdict = await judgeSentences(config, draftSentences, (part) => {
      const partLines = new Set(part.map((s) => s.line));
      const pairs = [...revised].filter(([line]) => partLines.has(line));
      return [
        `这章刚去过 AI 味，改之前整章评分是 ${beforeReport.overallScore}，用同一把尺子给现在的正文评分。`,
        `下面是改过的段落。逐段和原文比，改后没有明显更好的，把段号放进 keepOriginal：意思变了、丢了信息、添了原文没有的事实或威胁、和上下文接不上、句子被切碎、换上另一句套话、读着更别扭，都算没变好；全章最后一两句改完不如原来勾人，也算。${options.proofread ? '改对了错字病句、删掉了重复啰嗦，都算变好。' : ''}${overused.length > 0 ? `「${overused.join('」「')}」是全书用滥了特意换掉的，换掉本身算变好。` : ''}\n${pairs
          .map(([line, now]) => `段 ${line + 1}\n原文：${lines[line].trim()}\n改后：${now.trim()}`)
          .join('\n')}`,
      ];
    });
    for (const line of verdict.keepOriginal) {
      // 作者点名不要的词已经换掉了，就不退回去
      const removedBanned = customCliches.some((w) => lines[line]?.includes(w) && !revised.get(line)?.includes(w));
      if (!removedBanned) revised.delete(line);
    }
    keepChapterLength(lines, revised);

    // 留下的改稿和没动的段落用这次的点评，退回原文的段落用改之前的点评
    const findings = new Map<string, SentenceFinding>(beforeReport.sentences.filter((s) => s.riskScore > 0).map((s) => [s.text, s]));
    draftSentences.forEach(({ text: sentence }, index) => {
      const issue = verdict.issues.get(index);
      if (issue) findings.set(sentence, issue);
      else findings.delete(sentence);
    });
    const finalText = render();
    const finalSentences = listSentences(finalText);
    const issues = new Map(
      finalSentences.flatMap(({ text: sentence }, index) => {
        const issue = findings.get(sentence);
        return issue ? [[index, issue] as const] : [];
      }),
    );
    if (revised.size > 0) {
      afterReport = buildReport(finalText, finalSentences, { ...verdict, score: Math.min(verdict.score, beforeReport.overallScore), issues }, customCliches);
    }
  }

  const rewrittenText = render();
  const kept = targets.length - revised.size;
  return {
    originalText,
    rewrittenText,
    beforeReport,
    afterReport,
    scoreDelta: afterReport.overallScore - beforeReport.overallScore,
    wordCountDeltaPct: computeWordCountDeltaPct(originalText, rewrittenText),
    changedCount: revised.size,
    keptCount: kept,
    diff: lines.flatMap((line, i): DeAiDiffLine[] => {
      if (line.trim().length === 0) return [];
      const next = revised.get(i);
      return next === undefined
        ? [{ type: 'same', text: line }]
        : [{ type: 'removed', text: line }, { type: 'added', text: next }];
    }),
  };
}

/** 满 4000 字的章不能被改到 4000 字以下：从删得最多的段落开始退回原文 */
function keepChapterLength(lines: readonly string[], revised: Map<number, string>): void {
  const total = (): number => lines.reduce((sum, line, i) => sum + countChars(revised.get(i) ?? line), 0);
  if (countChars(lines.join('')) < CHAPTER_MIN_CHARS) return;
  const byLoss = [...revised]
    .map(([line, now]) => ({ line, loss: countChars(lines[line]) - countChars(now) }))
    .sort((a, b) => b.loss - a.loss);
  for (const { line, loss } of byLoss) {
    if (loss <= 0 || total() >= CHAPTER_MIN_CHARS) return;
    revised.delete(line);
  }
}
