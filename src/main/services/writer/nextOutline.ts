import type {
  ChapterItem,
  DraftOutline,
  NextChapterOutlineRequest,
  NextChapterOutlineResponse,
} from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, requireLlm } from '../llmClient';
import { buildStyleDemandBlock } from '../writerMemes';
import { excerptWrittenProse, priorContext } from './chapterEvidence';
import { formatOpenForeshadows } from './characters';
import { buildContinuityRules } from './continuityRules';
import type { WriterDeps } from './deps';
import { buildGenreCraftBlock } from './genreCraftPack';
import { buildMasterCraftBlock } from './masterCraftPack';
import { buildWritingWeightDirective } from './writingWeightPrompt';
import { formatEarlierChapters, recentText } from './recall';
import { buildWriterSkillBlock } from './skillBlock';
import { isRecord } from './textUtils';
import { buildTitleVarietyHint, CHAPTER_TITLE_RULES, formatChapterTitle } from '../../../shared/chapterTitle';
import { verifyAndPatchOutline } from './outlineFactCheck';

/** 下一章细纲：由 AI 续推；没接上、调用失败或缺字段都报错，不拿本地套路细纲顶替 */
export async function generateNextChapterOutline(
  deps: WriterDeps,
  req: NextChapterOutlineRequest,
): Promise<NextChapterOutlineResponse> {
  const llmConfig = await deps.getLlmConfig();
  requireLlm(llmConfig);

  const bookByNo = new Map((deps.bookChapters ?? []).map((c) => [c.chapterNo, c]));
  const recentSlice = req.recentChapters.filter((c) => c.chapterNo < req.nextChapterNo).slice(-3);
  const recentDigest = recentSlice
    .map((ch, idx) => {
      const isLatest = idx === recentSlice.length - 1;
      const stored = bookByNo.get(ch.chapterNo);
      // 优先从完整书库读实写正文（前端 IPC 为省流量可能提前截断或置空前两章正文）
      const fullProse =
        (stored?.content.trim().length ?? 0) >= ch.content.trim().length
          ? (stored?.content ?? ch.content)
          : ch.content;
      const prose = excerptWrittenProse(fullProse, isLatest ? 2000 : 700);
      const summary = stored?.chapterSummary?.trim() ?? '';
      const hideOldOutline = prose.length >= 600 && summary.length > 0;
      return [
        `第${ch.chapterNo}章 ${ch.title}`,
        summary ? `- 实际剧情摘要：${summary}` : '',
        !hideOldOutline && ch.outlineHook ? `- 钩子${prose ? '（参考）' : ''}：${ch.outlineHook}` : '',
        !hideOldOutline && ch.outlineConflict ? `- 冲突${prose ? '（参考）' : ''}：${ch.outlineConflict}` : '',
        !hideOldOutline && ch.outlinePayoff ? `- 爽点${prose ? '（参考）' : ''}：${ch.outlinePayoff}` : '',
        prose ? `- 实际正文节选（以已写出的事实为准）：\n${prose}` : '',
      ]
        .filter((line) => line.length > 0)
        .join('\n');
    })
    .join('\n\n');

  // 召回线索不混入长段近章原文，避免自指召回把上一章自己搜成 Top-1 挤占远章配额
  const recallFocus = [
    formatDraftOutline(req.draftOutline),
    ...recentSlice.map((ch) => {
      const summary = bookByNo.get(ch.chapterNo)?.chapterSummary?.trim() ?? '';
      return `${ch.title} ${summary || `${ch.outlineHook} ${ch.outlineConflict} ${ch.outlinePayoff}`}`;
    }),
  ]
    .filter((s) => s.length > 0)
    .join('\n');

  const { cast, ledgerBlock } = priorContext(
    req.nextChapterNo, req.characters, req.storyLedger, `${recallFocus}\n${recentText(deps.bookChapters, req.nextChapterNo)}`,
  );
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
          buildMasterCraftBlock('outline', req.nextChapterNo, req.project.styles),
          buildWritingWeightDirective('outline', req.nextChapterNo, req.project.writingWeights),
          `出场角色：\n${cast}`,
          `当前待回收伏笔：\n${formatOpenForeshadows(req.openForeshadows.filter((f) => f.plantedChapter <= req.nextChapterNo), recallFocus)}`,
          ledgerBlock,
          formatEarlierChapters(deps.bookChapters, req.nextChapterNo, recallFocus, recentSlice.length),
          buildWriterSkillBlock(req.project, 'outline', req.nextChapterNo),
          recentDigest ? `最近章节剧情衔接：\n${recentDigest}` : '',
          formatDraftOutline(req.draftOutline),
          CHAPTER_TITLE_RULES,
          buildTitleVarietyHint(recentSlice.map((ch) => ch.title)),
          '【防低质与反套路撞车铁律】每 2–3 章必须紧扣书名核心脑洞给一次实效反馈。连打两章后安排消化后果或人情变化，不用无来由的线索硬推转折。',
          buildContinuityRules(req.nextChapterNo),
          `返回严格 JSON 对象，字段依次为：check（100 字内：上章停在哪、这次与近两章的破局和收尾有何不同、哪条旧事实制约本章、谁还不知情）, title（只写正文标题，不要带「第N章」，必须为 4–10 个纯汉字、严禁任何标点符号如问号/感叹号/逗号、严禁口水反问与儿戏碎片、严禁逗号对仗章回体长题和剧透结局）, outlineHook（开篇场景钩子）, outlineConflict（核心矛盾与步步紧逼细节）, outlinePayoff（关键选择如何改变局势、代价和余波，标明到哪一步才揭底）, memeLine（本章最出彩的一句台词或金句，必须原创、贴合本世界语境，不用现代热词、网传名句或别家小说招牌话）。`,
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

  const drafted: ChapterItem = {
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
  const lockedFields = (['outlineHook', 'outlineConflict', 'outlinePayoff'] as const).filter(
    (k) => Boolean(req.draftOutline?.[k]?.trim()),
  );
  const chapter = await verifyAndPatchOutline(llmConfig, drafted, deps, {
    chapterNo: req.nextChapterNo,
    characters: req.characters,
    openForeshadows: req.openForeshadows,
    storyLedger: req.storyLedger,
    focusHint: recallFocus,
    lockedFields,
  });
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
