import type {
  ChapterReviseRequest,
  ChapterReviseResponse,
} from '../../../shared/types';
import { CHAPTER_MIN_CHARS } from '../../../shared/constants';
import { callLlmChat, requireLlm } from '../llmClient';
import { cleanChapterChunk } from './actRelay';
import { PROSE_NATURALNESS_TAIL_ANCHOR } from './chapterPrompt';
import { canonExcerpt, priorContext } from './chapterEvidence';
import { STORY_CHECKS } from './continuityRules';
import { DEFAULT_CHAPTER_TARGET_WORDS } from './constants';
import type { WriterDeps } from './deps';
import { formatSceneBeatsOverview } from './sceneBeats';
import { buildChapterSkillBlock } from './skillBlock';
import { clamp, countChars } from './textUtils';

export { reviewChapter } from './chapterReview';

/** 按审稿意见精修章节：由大模型完成，失败就报错，正文保持原样 */
export async function reviseChapterByReview(
  deps: WriterDeps,
  req: ChapterReviseRequest,
): Promise<ChapterReviseResponse> {
  const original = req.chapter.content.trim();
  if (original.length === 0) {
    return {
      revisedContent: '',
      fixedSummary: '本章暂无正文可精修。',
    };
  }

  const llmConfig = await deps.getLlmConfig();
  requireLlm(llmConfig);

  const targetWords = clamp(req.targetWords ?? DEFAULT_CHAPTER_TARGET_WORDS, 1200, 5500);
  const issueLines = req.issues
    .slice(0, 8)
    .map(
      (iss, idx) =>
        `${idx + 1}. [${iss.severity.toUpperCase()}/${iss.category}] ${iss.problem}（位置：${iss.excerpt}）→ 改法：${iss.fixSuggestion}`,
    )
    .join('\n');
  const { cast, ledgerBlock } = priorContext(req.chapter.chapterNo, req.characters, req.storyLedger, original);
  const beatsBlock =
    req.chapter.sceneBeats && req.chapter.sceneBeats.length > 0
      ? `【本章锁定分场剧本】\n${formatSceneBeatsOverview(req.chapter.sceneBeats)}`
      : '';

  const systemPrompt =
    buildChapterSkillBlock(req.project, req.chapter) +
    `\n${STORY_CHECKS}\n仅用上述标准复核本次修改，不改未被点名的情节。若意见缺乏依据，保留原文。细纲未写到的安排不得补成已发生的事实。\n` +
    '你是番茄小说金牌精修主编，专做“定点外科手术式精修”：只精准修复审稿意见点出的跑偏、逻辑、人设或节奏问题（审稿意见要求拆散 ≥120 字大段时可按动作/对白拆成短段），其余没有毛病的段落尽量原样保留，严禁扩写天气、光线、气味、心理独白或堆砌五感形容词拉长字数！直接输出修订后的完整纯正文，不要加任何标题、解释或 Markdown 标记。';
  const projectCanonBlock = [
    req.project.styles.length > 0 ? `作品标签：${req.project.styles.join('、')}` : '',
    req.project.premise.trim() ? `核心脑洞与主线：${canonExcerpt(req.project.premise, 520)}` : '',
    req.project.goldenFinger.trim() ? `硬核金手指规则（严禁违背其代价与限制）：${canonExcerpt(req.project.goldenFinger, 520)}` : '',
  ]
    .filter((line) => line.length > 0)
    .join('\n');

  // 超长正文（>4200字）拆成前半章与后半章两段精修，防止输出截断
  const originalChars = countChars(original);
  // 双向字数护栏：防截断写短（minTotal），更防模型把 4000 字精修膨化成 14000 字（maxTotal）
  const floorBase = Math.min(CHAPTER_MIN_CHARS, targetWords);
  const minTotal = originalChars >= floorBase ? floorBase : Math.round(originalChars * 0.85);
  const maxTotal = Math.max(Math.round(targetWords * 1.15), Math.round(originalChars * 1.15), minTotal + 600);
  const halfFloor = (half: string): number => Math.ceil((countChars(half) * minTotal) / originalChars);
  const halfCeil = (half: string): number => Math.ceil(Math.max(countChars(half) * 1.15, (maxTotal * countChars(half)) / originalChars));
  // 中文约 1.85 token/字；上限 8000 兼容 DeepSeek 等输出上限 8K 的模型
  const tokensFor = (chars: number): number => Math.min(8000, Math.round(chars * 2.2) + 400);
  try {
    if (originalChars <= 4200) {
      // 目标紧贴原稿与设定字数，既不写短也绝不扩写膨化
      const aimWords = clamp(
        Math.max(Math.round(targetWords * 0.95), originalChars),
        Math.round(minTotal * 1.05),
        Math.max(minTotal + 200, maxTotal - 150),
      );
      const askFull = async (retryNote: string): Promise<string> => cleanChapterChunk(await callLlmChat(
        llmConfig,
        [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              retryNote,
              `书名：《${req.project.title.replace(/^《|》$/g, '').trim()}》`,
              projectCanonBlock,
              `本章标题（必须严格贴合）：第 ${req.chapter.chapterNo} 章 ${req.chapter.title}`,
              `字数硬控红线（必须严格遵守）：原文 ${originalChars} 字、本章目标 ${targetWords} 字；精修成稿必须严格控制在 ${minTotal}–${maxTotal} 字之间（约 ${aimWords} 字）！只改审稿意见指出的句子，其余段落保持原样，严禁扩写环境/心理/五感描写拉长字数！`,
              `本章细纲：Hook=${req.chapter.outlineHook} ｜ 冲突=${req.chapter.outlineConflict} ｜ 爽点=${req.chapter.outlinePayoff}`,
              beatsBlock,
              `角色圣经：\n${cast}`,
              ledgerBlock,
              `【本次必须逐条修复的审稿意见】\n${issueLines || '1. 定点删去冗余修饰与 AI 套话，收紧注水段落，贴紧本章标题与细纲（严禁扩写增字）。'}`,
              `【原文】\n${original}`,
              PROSE_NATURALNESS_TAIL_ANCHOR,
              `请直接输出修订后的完整正文（严格控制在 ${minTotal}–${maxTotal} 字以内）：`,
            ]
              .filter((line) => line.length > 0)
              .join('\n\n'),
          },
        ],
        tokensFor(Math.max(originalChars, aimWords)),
      ));
      let revised = await askFull('');
      let revisedChars = countChars(revised);
      if (revisedChars < minTotal) {
        revised = await askFull(
          `上一版精修稿只有 ${revisedChars} 字，删掉了原文内容。这次按审稿意见改，但必须保留原文全部情节，成稿控制在 ${minTotal}–${maxTotal} 字之间。`,
        );
        revisedChars = countChars(revised);
      } else if (revisedChars > maxTotal) {
        revised = await askFull(
          `上一版精修稿膨化到了 ${revisedChars} 字，严重超过上限 ${maxTotal} 字（原文仅 ${originalChars} 字）。这次严禁扩写任何环境、天气、心理或五感描写，只定点修改审稿意见指出的那几处，其余原文照留，成稿严格控制在 ${minTotal}–${maxTotal} 字之间！`,
        );
        revisedChars = countChars(revised);
      }
      if (revisedChars < minTotal) {
        throw new Error(`大模型两次都写短了（${revisedChars} 字，原文 ${originalChars} 字）`);
      }
      if (revisedChars > maxTotal) {
        throw new Error(`精修稿膨化超标（${revisedChars} 字，上限 ${maxTotal} 字，原文 ${originalChars} 字），已拦截以防注水`);
      }
      return {
        revisedContent: revised,
        fixedSummary: `已按 ${req.issues.length || 1} 条主编审稿意见完成定点精修（${originalChars.toLocaleString()} → ${revisedChars.toLocaleString()} 字）。`,
      };
    }

    // 超过 4200 字的长稿（如 7169 字）：按段落中线切分上下两半，顺带按目标字数收紧注水
    const paragraphs = original.split(/\n+/).filter((p) => p.trim().length > 0);
    const mid = Math.max(1, Math.floor(paragraphs.length / 2));
    const firstHalf = paragraphs.slice(0, mid).join('\n\n');
    const secondHalf = paragraphs.slice(mid).join('\n\n');
    const halfBudget = Math.round(Math.max(targetWords, minTotal) * 0.52);

    const rawFirst = await callLlmChat(
      llmConfig,
      [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            `本章标题：第 ${req.chapter.chapterNo} 章 ${req.chapter.title}`,
            projectCanonBlock,
            `角色圣经：\n${cast}`,
            ledgerBlock,
            beatsBlock,
            `【审稿意见】\n${issueLines}`,
            PROSE_NATURALNESS_TAIL_ANCHOR,
            `当前精修【上半章】（定点修正跑偏、删掉多余修饰与氛围水文，严格控制在 ${halfFloor(firstHalf)}–${halfCeil(firstHalf)} 字之间，约 ${halfBudget} 字，严禁扩写增字或提前写完下半章高潮）：\n${firstHalf}`,
          ]
            .filter((line) => line.length > 0)
            .join('\n\n'),
        },
      ],
      tokensFor(countChars(firstHalf)),
    );
    // 半章写短或膨化超标就保留这半章原文，不拿残稿或水稿覆盖
    const cleanedFirst = cleanChapterChunk(rawFirst);
    const firstChars = countChars(cleanedFirst);
    const firstOk = firstChars >= halfFloor(firstHalf) && firstChars <= halfCeil(firstHalf);
    const revisedFirst = firstOk ? cleanedFirst : firstHalf;

    // 下半章失败只回退下半段原文，已成功的上半章精修结果保留
    let revisedSecond = secondHalf;
    let secondWarning: string | undefined;
    try {
      const rawSecond = await callLlmChat(
        llmConfig,
        [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              `本章标题：第 ${req.chapter.chapterNo} 章 ${req.chapter.title}`,
              projectCanonBlock,
              `角色圣经：\n${cast}`,
              ledgerBlock,
              `【审稿意见】\n${issueLines}`,
              `【刚精修完的上半章末尾（请无缝承接人名与场景）】\n${revisedFirst.slice(-900)}`,
              PROSE_NATURALNESS_TAIL_ANCHOR,
              `当前精修【下半章】（紧接上文定点修正问题、删去注水，严格控制在 ${halfFloor(secondHalf)}–${halfCeil(secondHalf)} 字之间，约 ${halfBudget} 字，严禁扩写增字）：\n${secondHalf}`,
            ]
              .filter((line) => line.length > 0)
              .join('\n\n'),
          },
        ],
        tokensFor(countChars(secondHalf)),
      );
      const cleanedSecond = cleanChapterChunk(rawSecond);
      const secondChars = countChars(cleanedSecond);
      if (secondChars >= halfFloor(secondHalf) && secondChars <= halfCeil(secondHalf)) {
        revisedSecond = cleanedSecond;
      } else {
        secondWarning = secondChars > halfCeil(secondHalf)
          ? '下半章精修稿膨化超标，下半段已保留原文。'
          : '下半章精修稿写短了，下半段已保留原文。';
      }
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : '请求失败';
      secondWarning = `下半章精修失败（${reason}），下半段已保留原文，上半章精修结果已保留。`;
    }
    const merged = `${revisedFirst}\n\n${revisedSecond}`.trim();
    const firstWarn = firstOk
      ? ''
      : firstChars > halfCeil(firstHalf)
        ? '上半章精修稿膨化超标，上半段已保留原文。'
        : '上半章精修稿写短了，上半段已保留原文。';
    const halfWarning = [firstWarn, secondWarning ?? ''].join('').trim();
    return {
      revisedContent: merged,
      fixedSummary: `已分上下半章按审稿意见完成精修与控字（${originalChars.toLocaleString()} 字 → ${countChars(merged).toLocaleString()} 字）。`,
      ...(halfWarning ? { warning: halfWarning } : {}),
    };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : '请求失败';
    throw new Error(`${reason}，正文没有改动，可以再点一次`);
  }
}
