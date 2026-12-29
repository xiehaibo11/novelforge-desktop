import type {
  ChapterReviseRequest,
  ChapterReviseResponse,
} from '../../../shared/types';
import { CHAPTER_MIN_CHARS } from '../../../shared/constants';
import { inferDeAiGenreProfile } from '../../../shared/deAiGenre';
import { callLlmChat, isLlmConfigured } from '../llmClient';
import { cleanChapterChunk } from './actRelay';
import { formatCharacterSummary } from './characters';
import { DEFAULT_CHAPTER_TARGET_WORDS } from './constants';
import type { WriterDeps } from './deps';
import { formatSceneBeatsOverview } from './sceneBeats';
import { buildWriterSkillBlock } from './skillBlock';
import { formatStoryLedgerContext } from './storyLedger';
import { clamp, countChars } from './textUtils';

export { reviewChapter } from './chapterReview';

/** 按审稿意见精修章节：大模型优先，失败回退本地规则精修 */
export async function reviseChapterByReview(
  deps: WriterDeps,
  req: ChapterReviseRequest,
): Promise<ChapterReviseResponse> {
  const original = req.chapter.content.trim();
  if (original.length === 0) {
    return {
      revisedContent: '',
      fixedSummary: '本章暂无正文可精修。',
      modeUsed: 'local',
    };
  }

  const fallbackLocalRevise = async (warning?: string): Promise<ChapterReviseResponse> => {
    const deAiRes = await deps.deAi.rewriteDeAi(original, {
      mode: 'local',
      intensity: 'medium',
      preserveDialogue: true,
      styleTags: req.project.styles,
      genreProfile: inferDeAiGenreProfile(req.project.styles),
    });
    return {
      revisedContent: deAiRes.rewrittenText,
      fixedSummary: `已使用本地规则清洗套话与书面腔（AI 味分变化 ${deAiRes.scoreDelta}）；若需重写跑偏场景建议开启大模型精修。`,
      modeUsed: 'local',
      ...(warning ? { warning } : {}),
    };
  };

  if (!req.useLlm) {
    return fallbackLocalRevise();
  }
  const llmConfig = await deps.getLlmConfig();
  if (!isLlmConfigured(llmConfig)) {
    return fallbackLocalRevise('未配置大模型，已使用本地规则进行细节与去 AI 味精修。');
  }

  const targetWords = clamp(req.targetWords ?? DEFAULT_CHAPTER_TARGET_WORDS, 1200, 5500);
  const issueLines = req.issues
    .slice(0, 8)
    .map(
      (iss, idx) =>
        `${idx + 1}. [${iss.severity.toUpperCase()}/${iss.category}] ${iss.problem}（位置：${iss.excerpt}）→ 改法：${iss.fixSuggestion}`,
    )
    .join('\n');
  const ledgerBlock = formatStoryLedgerContext(req.storyLedger);
  const beatsBlock =
    req.chapter.sceneBeats && req.chapter.sceneBeats.length > 0
      ? `【本章锁定分场剧本】\n${formatSceneBeatsOverview(req.chapter.sceneBeats)}`
      : '';

  const systemPrompt =
    buildWriterSkillBlock(req.project, 'chapter', req.chapter.chapterNo) +
    '\n只在原文和审稿意见范围内应用以上技巧，不新增支线或改变既有事实。\n' +
    '你是番茄小说月入十万级金牌精修主编，擅长根据审稿意见对已有章节正文进行“定点外科手术式精修”：严格拉回跑偏的场景与标题锚点，补足五感/器物/微动作细节，统一角色姓名与记忆账本，剔除注水废话与 AI 套话。直接输出修订后的完整纯正文，不要加任何标题、解释或 Markdown 标记。';

  // 超长正文（>4200字）拆成前半章与后半章两段精修，防止输出截断
  const originalChars = countChars(original);
  // 精修稿直接覆盖章节：满单章底线的不得低于底线，短章不得少于原文 85%，防止截断或删稿把正文改短
  const floorBase = Math.min(CHAPTER_MIN_CHARS, targetWords);
  const minTotal = originalChars >= floorBase ? floorBase : Math.round(originalChars * 0.85);
  const halfFloor = (half: string): number => Math.ceil((countChars(half) * minTotal) / originalChars);
  // 中文约 1.85 token/字；上限 8000 兼容 DeepSeek 等输出上限 8K 的模型
  const tokensFor = (chars: number): number => Math.min(8000, Math.round(chars * 2.2) + 400);
  try {
    if (originalChars <= 4200) {
      // 目标定在底线之上约一成：目标与底线相同时，模型稍微写短一点整稿就会被丢弃
      const aimWords = Math.max(
        Math.min(targetWords, Math.max(Math.round(targetWords * 0.9), originalChars)),
        Math.round(minTotal * 1.1),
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
              `本章标题（必须严格贴合）：第 ${req.chapter.chapterNo} 章 ${req.chapter.title}`,
              `目标成稿字数：约 ${aimWords} 字，不得少于 ${minTotal} 字`,
              `本章细纲：Hook=${req.chapter.outlineHook} ｜ 冲突=${req.chapter.outlineConflict} ｜ 爽点=${req.chapter.outlinePayoff}`,
              beatsBlock,
              `角色圣经：\n${formatCharacterSummary(req.characters)}`,
              ledgerBlock,
              `【本次必须逐条修复的审稿意见】\n${issueLines || '1. 强化五感与动作细节，收紧注水段落，贴紧本章标题与细纲。'}`,
              `【原文】\n${original}`,
              '请直接输出修订后的完整正文：',
            ]
              .filter((line) => line.length > 0)
              .join('\n\n'),
          },
        ],
        tokensFor(Math.max(originalChars, aimWords)),
      ));
      let revised = await askFull('');
      if (countChars(revised) < minTotal) {
        revised = await askFull(
          `上一版精修稿只有 ${countChars(revised)} 字，删掉了原文内容。这次按审稿意见改，但必须保留原文全部情节，成稿不少于 ${minTotal} 字。`,
        );
      }
      if (countChars(revised) < minTotal) {
        return fallbackLocalRevise(
          `大模型精修稿只有 ${countChars(revised)} 字（原文 ${originalChars} 字），疑似截断或删稿，已回退本地规则精修，正文没有被改短。`,
        );
      }
      return {
        revisedContent: revised,
        fixedSummary: `已按 ${req.issues.length || 1} 条主编审稿意见完成全章精修（成稿 ${countChars(revised).toLocaleString()} 字）。`,
        modeUsed: 'llm',
      };
    }

    // 超过 4200 字的长稿（如 7169 字）：按段落中线切分上下两半，顺带按目标字数收紧注水
    const paragraphs = original.split(/\n+/).filter((p) => p.trim().length > 0);
    const mid = Math.max(1, Math.floor(paragraphs.length / 2));
    const firstHalf = paragraphs.slice(0, mid).join('\n\n');
    const secondHalf = paragraphs.slice(mid).join('\n\n');
    const halfBudget = Math.round(Math.max(targetWords, minTotal) * 0.55);

    const rawFirst = await callLlmChat(
      llmConfig,
      [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            `本章标题：第 ${req.chapter.chapterNo} 章 ${req.chapter.title}`,
            `角色圣经：\n${formatCharacterSummary(req.characters)}`,
            ledgerBlock,
            beatsBlock,
            `【审稿意见】\n${issueLines}`,
            `当前精修【上半章】（请修正跑偏、拉满具体感官细节并精简注水，字数控制在约 ${halfBudget} 字、不得少于 ${halfFloor(firstHalf)} 字，严禁提前写完下半章高潮）：\n${firstHalf}`,
          ]
            .filter((line) => line.length > 0)
            .join('\n\n'),
        },
      ],
      tokensFor(countChars(firstHalf)),
    );
    // 半章写短（截断或删稿）就保留这半章原文，不拿残稿覆盖
    const cleanedFirst = cleanChapterChunk(rawFirst);
    const firstOk = countChars(cleanedFirst) >= halfFloor(firstHalf);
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
              `角色圣经：\n${formatCharacterSummary(req.characters)}`,
              ledgerBlock,
              `【审稿意见】\n${issueLines}`,
              `【刚精修完的上半章末尾（请无缝承接人名与场景）】\n${revisedFirst.slice(-900)}`,
              `当前精修【下半章】（请紧接上文修正设定、补强打脸细节与章末悬念，并精简注水，字数控制在约 ${halfBudget} 字、不得少于 ${halfFloor(secondHalf)} 字）：\n${secondHalf}`,
            ]
              .filter((line) => line.length > 0)
              .join('\n\n'),
          },
        ],
        tokensFor(countChars(secondHalf)),
      );
      const cleanedSecond = cleanChapterChunk(rawSecond);
      if (countChars(cleanedSecond) >= halfFloor(secondHalf)) {
        revisedSecond = cleanedSecond;
      } else {
        secondWarning = '下半章精修稿写短了，下半段已保留原文。';
      }
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : '请求失败';
      secondWarning = `下半章精修失败（${reason}），下半段已保留原文，上半章精修结果已保留。`;
    }
    const merged = `${revisedFirst}\n\n${revisedSecond}`.trim();
    const halfWarning = [firstOk ? '' : '上半章精修稿写短了，上半段已保留原文。', secondWarning ?? ''].join('').trim();
    return {
      revisedContent: merged,
      fixedSummary: `已分上下半章按审稿意见完成精修与去水收紧（${originalChars.toLocaleString()} 字 → ${countChars(merged).toLocaleString()} 字）。`,
      modeUsed: 'llm',
      ...(halfWarning ? { warning: halfWarning } : {}),
    };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : '请求失败';
    return fallbackLocalRevise(`大模型精修失败（${reason}），已自动回退本地规则精修。`);
  }
}
