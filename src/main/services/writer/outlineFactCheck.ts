// 动笔前前置连续性审校：按互斥分区（梗概 + 更早章深挖原文 + 近 3 章实录 + 不可逆铁账）核查细纲与分场，
// 代码侧验真原话证据后再改写，避免 4 万字重复膨胀与低努力度模型幻觉误改。
import { diagnoseChapterTitle, formatChapterTitle } from '../../../shared/chapterTitle';
import type {
  ChapterItem,
  ChapterSceneBeat,
  CharacterCard,
  ForeshadowItem,
  LlmConfig,
  StoryLedger,
} from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse } from '../llmClient';
import { formatCharacterSummary, formatOpenForeshadows } from './characters';
import type { WriterDeps } from './deps';
import { preferFastCliJsonConfig } from './deps';
import { formatEarlierSummaries, recallPassages, recentText } from './recall';
import { normalizeSceneBeats } from './sceneBeats';
import { formatStoryLedgerContext } from './storyLedger';
import { isRecord } from './textUtils';

const RECENT_FULL_CHAPTERS = 3;
const RECENT_FULL_BUDGET = 6000;
const EARLIER_SUMMARY_BUDGET = 4500;
const EARLIER_RECALL_BUDGET = 7500;

export interface PlanAuditContext {
  readonly chapterNo: number;
  readonly characters: readonly CharacterCard[];
  readonly openForeshadows: readonly ForeshadowItem[];
  readonly storyLedger?: StoryLedger;
  /** 上游轻量检索线索（如作者预填细纲关键词，严禁塞大段近章原文防自指召回） */
  readonly focusHint?: string;
  /** 作者已手填并锁定的细纲字段，核对时尽量围绕它们调整其余字段而非静默覆写 */
  readonly lockedFields?: readonly ('outlineHook' | 'outlineConflict' | 'outlinePayoff')[];
}

const AUDIT_CHECKLIST = [
  '核查这五类高发吃书，每条冲突必须能从下方前文或不可逆铁账中照抄一句相反原话（before）；抄不出就不要报冲突：',
  '1) 已结束/已考完的大事件（如大考、会审）是否被误写成“几天后才发生”；',
  '2) 已耗尽、已销毁或已归还他人的物品道具是否又被凭空拿出来用；',
  '3) 角色的永久伤残、左右手（如右臂已废却用右手拿兵器）、生死或收押状态是否写反；',
  '4) 古代时辰加减（一时辰=八刻钟；寅→卯→辰→巳→午→未→申→酉→戌→亥→子→丑相邻一时辰，半个时辰=四刻钟）、天数间隔、人数/马匹/道具数量是否算错；',
  '5) 过往事件的发生地点、人物归属（如谁留下的遗物、谁在哪丢的东西）是否张冠李戴。',
].join('\n');

const bare = (text: string): string =>
  text.replace(/[\s“”"'‘’「」『』【】，。！？；：、…—.,!?()（）·]/g, '');

function hasProvenConflict(conflicts: unknown, evidence: string): boolean {
  if (!Array.isArray(conflicts) || conflicts.length === 0) return false;
  const evBare = bare(evidence);
  let hasStructured = false;
  for (const item of conflicts) {
    if (isRecord(item) && typeof item.before === 'string') {
      hasStructured = true;
      const beforeBare = bare(item.before);
      if (beforeBare.length >= 4 && evBare.includes(beforeBare)) return true;
    }
  }
  // 兼容旧单测/简化模型返回纯字符串数组，只要没有提供虚假 structured before 即放行
  if (!hasStructured) {
    return conflicts.some((item) => typeof item === 'string' && item.trim().length > 0);
  }
  return false;
}

function sliceRecentChapters(written: readonly ChapterItem[]): string {
  const picked = written.slice(-RECENT_FULL_CHAPTERS);
  if (picked.length === 0) return '';
  const perChapterMax = Math.floor(RECENT_FULL_BUDGET / picked.length);
  return picked
    .map((c) => {
      const body = c.content.trim();
      if (body.length <= perChapterMax) {
        return `【第${c.chapterNo}章《${c.title}》正文实录】\n${body}`;
      }
      const head = Math.floor(perChapterMax * 0.25);
      const midLen = Math.floor(perChapterMax * 0.25);
      const tail = perChapterMax - head - midLen;
      const midStart = Math.max(head, Math.floor((body.length - midLen) / 2));
      const excerpt = `${body.slice(0, head)}\n…\n${body.slice(midStart, midStart + midLen)}\n…\n${body.slice(-tail)}`;
      return `【第${c.chapterNo}章《${c.title}》正文实录】\n${excerpt}`;
    })
    .join('\n\n');
}

/** 互斥分区装配证据：梗概一次 + 更早章原文一次（排除近 3 章）+ 近 3 章正文实录一次，彻底杜绝三重重复 */
function buildPlanEvidence(
  bookChapters: readonly ChapterItem[],
  ctx: PlanAuditContext,
  draftQuery: string,
): string {
  const prior = bookChapters.filter((c) => c.chapterNo < ctx.chapterNo && c.content.trim().length > 0);
  if (prior.length === 0) return '';
  const ledgerIsPrior =
    ctx.storyLedger !== undefined &&
    ctx.storyLedger.chapterEvents.length > 0 &&
    ctx.storyLedger.chapterEvents.every((e) => e.chapterNo < ctx.chapterNo);
  const older = prior.slice(0, -RECENT_FULL_CHAPTERS);
  const summaries = formatEarlierSummaries(prior, ctx.chapterNo, draftQuery, EARLIER_SUMMARY_BUDGET);
  const deepRecall = recallPassages(older, draftQuery, EARLIER_RECALL_BUDGET);
  return [
    summaries,
    deepRecall ? `【更早章节相关原文 · 人名/地点/道具/数目以此为准】\n${deepRecall}` : '',
    sliceRecentChapters(prior),
    formatStoryLedgerContext(ctx.storyLedger, ctx.chapterNo, draftQuery),
    ctx.characters.length > 0
      ? `【角色圣经】\n${formatCharacterSummary(ctx.characters, `${draftQuery}\n${recentText(bookChapters, ctx.chapterNo)}`, ledgerIsPrior)}`
      : '',
    ctx.openForeshadows.length > 0
      ? `【待回收伏笔】\n${formatOpenForeshadows(ctx.openForeshadows, draftQuery)}`
      : '',
  ]
    .filter((b) => b.length > 0)
    .join('\n\n');
}

/** 续推细纲定稿前自审：有实证冲突才改对细纲与对应标题，尊重作者手填字段；失败时原样放行 */
export async function verifyAndPatchOutline(
  llmConfig: LlmConfig,
  chapter: ChapterItem,
  deps: WriterDeps,
  ctx: PlanAuditContext,
): Promise<ChapterItem> {
  const prior = (deps.bookChapters ?? []).filter(
    (c) => c.chapterNo < ctx.chapterNo && c.content.trim().length > 0,
  );
  if (prior.length === 0) return chapter;

  const locked = new Set(ctx.lockedFields ?? []);
  const titleIssues = diagnoseChapterTitle(chapter.title);
  // 若作者自己把三拍全手填死了且标题也合规，核对细纲字段前端也会丢弃，直接跳过省一次 LLM
  if (
    titleIssues.length === 0 &&
    locked.has('outlineHook') &&
    locked.has('outlineConflict') &&
    locked.has('outlinePayoff')
  ) {
    return chapter;
  }

  const draftQuery = [
    chapter.title,
    chapter.outlineHook,
    chapter.outlineConflict,
    chapter.outlinePayoff,
    chapter.memeLine,
    ctx.focusHint ?? '',
  ]
    .filter((s) => s.length > 0)
    .join('\n');
  const evidence = buildPlanEvidence(deps.bookChapters ?? [], ctx, draftQuery);
  if (!evidence) return chapter;

  const lockedNote =
    locked.size > 0
      ? `注意：以下字段为作者手写锁定（${[...locked].join('、')}），请尽量保留其核心意图，不要擅自改得面目全非导致与其余拍脱节。`
      : '';
  const titleAuditNote =
    titleIssues.length > 0
      ? `【标题合规待修】当前标题「${chapter.title}」不合规：${titleIssues.join('；')}。无论有无剧情冲突，请在 JSON 的 title 字段给出 4–10 个纯汉字、无标点、无口水反问与儿戏碎片的修正标题（不带「第N章」）。`
      : '';

  try {
    const raw = await callLlmChat(
      { ...preferFastCliJsonConfig(llmConfig), cliEffort: 'low' },
      [
        {
          role: 'system',
          content:
            '你是长篇网文连续性终审主编，专在动笔写正文前拦住吃书细纲与不合规章名。严格只输出单个 JSON 对象，不要任何解释。',
        },
        {
          role: 'user',
          content: [
            `下面是第 ${chapter.chapterNo} 章刚拟好的四拍细纲，请对照前文原文与全书账本逐条核查。`,
            AUDIT_CHECKLIST,
            titleAuditNote,
            lockedNote,
            evidence,
            `【待审的第 ${chapter.chapterNo} 章细纲】\n标题：${chapter.title}\n- outlineHook：${chapter.outlineHook}\n- outlineConflict：${chapter.outlineConflict}\n- outlinePayoff：${chapter.outlinePayoff}\n- memeLine：${chapter.memeLine}`,
            '若完全没有实打实的吃书矛盾，返回 {"conflicts":[]}（若上方标明标题不合规，仍请一并返回合规的 4–10 字纯汉字 title）；若有冲突，每条必须给出前文原话 before 和原因 why，只在保留原冲突张力和爽点节奏的前提下修正吃书处（同步返回 4–10 字纯汉字无标点修正标题 title，不带「第N章」），返回：{"conflicts":[{"before":"照抄前文或铁账相反原话","why":"冲突简述"}],"title":"可选修正后标题","outlineHook":"改后开篇钩子","outlineConflict":"改后核心冲突","outlinePayoff":"改后章节爽点","memeLine":"改后金句"}',
          ]
            .filter((line) => line.length > 0)
            .join('\n\n'),
        },
      ],
      1800,
      deps.signal,
    );
    const parsed = extractJsonFromLlmResponse(raw);
    if (!isRecord(parsed)) return chapter;
    const hasCanonConflict = hasProvenConflict(parsed.conflicts, evidence);
    const candidateTitle =
      typeof parsed.title === 'string' && parsed.title.trim().length > 0
        ? formatChapterTitle(chapter.chapterNo, parsed.title)
        : '';
    const fixTitleOnly =
      !hasCanonConflict && titleIssues.length > 0 && candidateTitle.length > 0 && diagnoseChapterTitle(candidateTitle).length === 0;
    if (!hasCanonConflict && !fixTitleOnly) {
      return chapter;
    }
    if (fixTitleOnly) {
      return { ...chapter, title: candidateTitle };
    }
    const pick = (key: 'outlineHook' | 'outlineConflict' | 'outlinePayoff' | 'memeLine', fallback: string): string => {
      if (key !== 'memeLine' && locked.has(key)) return fallback;
      const v = parsed[key];
      return typeof v === 'string' && v.trim().length > 0 ? v.trim() : fallback;
    };
    const nextTitle =
      candidateTitle.length > 0 && diagnoseChapterTitle(candidateTitle).length === 0
        ? candidateTitle
        : chapter.title;
    return {
      ...chapter,
      title: nextTitle,
      outlineHook: pick('outlineHook', chapter.outlineHook),
      outlineConflict: pick('outlineConflict', chapter.outlineConflict),
      outlinePayoff: pick('outlinePayoff', chapter.outlinePayoff),
      memeLine: pick('memeLine', chapter.memeLine),
    };
  } catch (err: unknown) {
    if (deps.signal?.aborted) throw err;
    return chapter;
  }
}

/** 4 幕分场定稿前自审：开写第 1 幕前把分场卡里的道具归属、左右手、时辰与前文吃书修正干净；失败或中断时回退原分场不白费 */
export async function verifyAndPatchSceneBeats(
  llmConfig: LlmConfig,
  beats: ChapterSceneBeat[],
  chapter: ChapterItem,
  deps: WriterDeps,
  ctx: PlanAuditContext,
): Promise<ChapterSceneBeat[]> {
  const prior = (deps.bookChapters ?? []).filter(
    (c) => c.chapterNo < ctx.chapterNo && c.content.trim().length > 0,
  );
  if (prior.length === 0 || beats.length < 4) return beats;

  const draftQuery = [
    chapter.title,
    ...beats.map(
      (b) =>
        `第${b.actNo}幕 ${b.location} ${b.charactersPresent.join('、')} ${b.startState} ${b.goal} ${b.endState}`,
    ),
    ctx.focusHint ?? '',
  ]
    .filter((s) => s.length > 0)
    .join('\n');
  const evidence = buildPlanEvidence(deps.bookChapters ?? [], ctx, draftQuery);
  if (!evidence) return beats;

  try {
    const raw = await callLlmChat(
      { ...preferFastCliJsonConfig(llmConfig), cliEffort: 'low' },
      [
        {
          role: 'system',
          content:
            '你是长篇网文分场剧本终审主编，专在动笔写第 1 幕前把分场卡里的吃书、左右手写反、时辰算错与已耗尽物品修正干净。严格只输出单个 JSON 对象，不要任何解释。',
        },
        {
          role: 'user',
          content: [
            `下面是第 ${chapter.chapterNo} 章刚拆好的 4 幕分场剧本卡，请对照前文原文与全书账本逐条核查。`,
            AUDIT_CHECKLIST,
            evidence,
            `【待审的第 ${chapter.chapterNo} 章 4 幕分场】\n${JSON.stringify(beats)}`,
            '若没有实打实的吃书矛盾，返回 {"conflicts":[]}；若有冲突，每条必须给出前文原话 before 和原因 why，保留原 4 幕结构与看点只修吃书细节，返回完整 4 幕：{"conflicts":[{"before":"照抄前文或铁账相反原话","why":"冲突简述"}],"sceneBeats":[...]}',
          ].join('\n\n'),
        },
      ],
      2000,
      deps.signal,
    );
    const parsed = extractJsonFromLlmResponse(raw);
    if (!isRecord(parsed) || !hasProvenConflict(parsed.conflicts, evidence)) {
      return beats;
    }
    const patched = normalizeSceneBeats(parsed, []);
    return patched.length >= 4 ? patched : beats;
  } catch (err: unknown) {
    if (deps.signal?.aborted) throw err;
    return beats;
  }
}
