import type {
  ChapterItem,
  DraftOutline,
  NextChapterOutlineRequest,
  NextChapterOutlineResponse,
} from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, requireLlm } from '../llmClient';
import { buildStyleDemandBlock } from '../writerMemes';
import { formatCharacterSummary, formatOpenForeshadows } from './characters';
import { buildContinuityRules } from './continuityRules';
import type { WriterDeps } from './deps';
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

  const recentDigest = req.recentChapters
    .slice(-2)
    .map((ch) => {
      const tail = ch.content.trim().slice(-450);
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
          `出场角色：\n${formatCharacterSummary(req.characters, `${focus}\n${recentText(deps.bookChapters, req.nextChapterNo)}`)}`,
          `当前待回收伏笔：\n${formatOpenForeshadows(req.openForeshadows, focus)}`,
          formatStoryLedgerContext(req.storyLedger),
          formatEarlierChapters(deps.bookChapters, req.nextChapterNo, focus),
          buildWriterSkillBlock(req.project, 'outline', req.nextChapterNo),
          recentDigest ? `最近章节剧情衔接：\n${recentDigest}` : '',
          formatDraftOutline(req.draftOutline),
          CHAPTER_TITLE_RULES,
          buildContinuityRules(req.nextChapterNo),
          `返回严格 JSON 对象，字段依次为：check（80 字内：上一章停在哪、本章怎么接、标题和细纲对不对得上，先核对再写后面的字段）, title（只写正文标题，不要带「第N章」）, outlineHook（开篇场景钩子）, outlineConflict（核心矛盾与步步紧逼细节）, outlinePayoff（主角底牌破局与爽点收益）, memeLine（本章最出彩的一句台词或金句，必须原创、贴着本章的人和事，不用网上流传的名句或别家小说的招牌话）。`,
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
