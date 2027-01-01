import type {
  ChapterItem,
  DraftOutline,
  NextChapterOutlineRequest,
  NextChapterOutlineResponse,
} from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, requireLlm } from '../llmClient';
import { buildStyleDemandBlock } from '../writerMemes';
import { CLICHE_AI_NAMING_PROMPT_RULE } from './characterFilter';
import { formatCharacterSummary, formatOpenForeshadows } from './characters';
import { buildContinuityRules } from './continuityRules';
import type { WriterDeps } from './deps';
import { buildGenreCraftBlock } from './genreCraftPack';
import { formatEarlierChapters, recentText } from './recall';
import { buildWriterSkillBlock } from './skillBlock';
import { formatStoryLedgerContext } from './storyLedger';
import { isRecord } from './textUtils';
import { CHAPTER_TITLE_RULES, formatChapterTitle } from '../../../shared/chapterTitle';

/** 下一章细纲：由 AI 续推；没接上、调用失败或缺字段都报错，不拿本地套路细纲顶替 */
export async function generateNextChapterOutline(
  deps: WriterDeps,
  req: NextChapterOutlineRequest,
): Promise<NextChapterOutlineResponse> {
  const llmConfig = await deps.getLlmConfig();
  requireLlm(llmConfig);

  const recentSlice = req.recentChapters.slice(-3);
  const recentDigest = recentSlice
    .map((ch, idx) => {
      const tail = idx === recentSlice.length - 1 ? ch.content.trim().slice(-450) : '';
      return [
        `第${ch.chapterNo}章 ${ch.title}`,
        `- 钩子：${ch.outlineHook}`,
        `- 冲突：${ch.outlineConflict}`,
        `- 爽点：${ch.outlinePayoff}`,
        tail ? `- 正文末尾节选：${tail}` : '',
      ]
        .filter((line) => line.length > 0)
        .join('\n');
    })
    .join('\n\n');

  const focus = `${formatDraftOutline(req.draftOutline)}\n${recentDigest}`;

  const raw = await callLlmChat(
    // 前文、账本和伏笔越积越多，默认思考深度写到二十多章就会超时
    { ...llmConfig, cliEffort: 'medium' },
    [
      {
        role: 'system',
        content:
          '你是资深中文网文连载大纲策划，擅长紧扣前文伏笔与人物关系设计节奏炸裂、适合扩写成 4000 字大章的下一章四拍细纲。严格只输出单个 JSON 对象，不要任何解释。',
      },
      {
        role: 'user',
        content: [
          `请为小说《${req.project.title.replace(/^《|》$/g, '').trim()}》规划第 ${req.nextChapterNo} 章的完整四拍细纲（本章将按 4000 字标准大章扩写，冲突与信息量要饱满）：`,
          `核心梗概：${req.project.premise}`,
          `核心金手指：${req.project.goldenFinger}`,
          `风格标签：${req.project.styles.join('、') || '快节奏、强钩子'}`,
          buildStyleDemandBlock(req.project.styles),
          buildGenreCraftBlock(req.project.styles, req.project.goldenFinger),
          `出场角色：\n${formatCharacterSummary(req.characters, `${focus}\n${recentText(deps.bookChapters, req.nextChapterNo)}`)}`,
          `当前待回收伏笔：\n${formatOpenForeshadows(req.openForeshadows, focus)}`,
          formatStoryLedgerContext(req.storyLedger),
          formatEarlierChapters(deps.bookChapters, req.nextChapterNo, focus),
          buildWriterSkillBlock(req.project, 'outline', req.nextChapterNo),
          recentDigest ? `最近章节剧情衔接：\n${recentDigest}` : '',
          formatDraftOutline(req.draftOutline),
          CHAPTER_TITLE_RULES,
          `【防低质与反套路撞车铁律】对照上方最近 2-3 章：1) 严禁连续两章复用同一套打脸模板、同一类章末钩子或靠“反派无故降智 / 摸尸掉下一关密信”硬推剧情；2) 本章必须至少带来「新信息 / 关系变化 / 冲突升级」之一，并落下一件具体可感的小收获（拒绝纯赶路水字数）；3) 高烈度死斗连排不超过两章，连打两章后主动切入慢档人情、经营、复盘或修养，并严格守住前文定下的金手指代价与战力上限；4) 每 2–3 章必须紧扣书名核心脑洞与金手指给一次可见进展或实效反馈，严禁连写多章把书名卖点写隐身，破局后可适时安排高位对手冷静复盘惊出冷汗；5) ${CLICHE_AI_NAMING_PROMPT_RULE}`,
          buildContinuityRules(req.nextChapterNo),
          `返回严格 JSON 对象，字段依次为：check（100 字内：上一章停在哪、近两章用了哪种冲突/爽点/钩子、本章怎么换打法避撞车且核对标题与细纲一致）, title（只写正文标题，不要带「第N章」）, outlineHook（开篇场景钩子）, outlineConflict（核心矛盾与步步紧逼细节）, outlinePayoff（主角底牌破局、真实代价与爽点余波）, memeLine（本章最出彩的一句台词或金句，必须原创、贴合本世界语境，不用现代热词、网传名句或别家小说招牌话）。`,
        ]
          .filter((line) => line.length > 0)
          .join('\n\n'),
      },
    ],
    1800,
    deps.signal,
  );

  const parsed = extractJsonFromLlmResponse(raw);
  const text = (key: string): string => {
    const value = isRecord(parsed) ? parsed[key] : undefined;
    return typeof value === 'string' ? value.trim() : '';
  };
  if (!text('title') || !text('outlineHook') || !text('outlineConflict') || !text('outlinePayoff')) {
    throw new Error('AI 返回的细纲缺标题、钩子、冲突或爽点');
  }

  const chapter: ChapterItem = {
    id: `ch-next-${Date.now()}-${req.nextChapterNo}-${Math.random().toString(36).slice(2, 5)}`,
    chapterNo: req.nextChapterNo,
    title: formatChapterTitle(req.nextChapterNo, text('title')),
    outlineHook: text('outlineHook'),
    outlineConflict: text('outlineConflict'),
    outlinePayoff: text('outlinePayoff'),
    memeLine: text('memeLine'),
    content: '',
    status: 'outline',
    updatedAt: new Date().toISOString(),
  };
  return { chapter };
}

function formatDraftOutline(draft: DraftOutline | undefined): string {
  if (!draft) return '';
  const lines = [
    draft.outlineHook.trim() ? `- 钩子：${draft.outlineHook.trim()}` : '',
    draft.outlineConflict.trim() ? `- 冲突：${draft.outlineConflict.trim()}` : '',
    draft.outlinePayoff.trim() ? `- 爽点：${draft.outlinePayoff.trim()}` : '',
  ].filter((line) => line.length > 0);
  return lines.length > 0 ? `作者已经定好的本章细纲（标题和其余几拍都必须围绕它，不得另起剧情）：\n${lines.join('\n')}` : '';
}
