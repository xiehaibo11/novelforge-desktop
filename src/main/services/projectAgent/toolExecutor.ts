// AI 立项对话查询与检索类工具执行器（番茄热榜、拆书资产、全网书名查重）及统一分发入口。
import type {
  DeconstructedBook,
  ReferenceBookCardItem,
  TitleCandidateCardItem,
} from '../../../shared/types';
import { isRecord } from '../llm/utils';
import { detectSourceTitleLeak } from '../titleCheckService';
import {
  formatBookBrackets,
  runApplyProjectSkills,
  runLoadSkills,
  runProposeSettings,
  runSaveCustomSkill,
} from './toolExecutorMutations';
import type { ParsedToolInvocation } from './toolProtocol';
import type { AgentToolContext, ToolExecutionOutcome } from './toolTypes';

export { describeToolStart, type AgentToolContext, type ToolExecutionOutcome } from './toolTypes';

export async function executeProjectAgentTool(
  ctx: AgentToolContext,
  inv: ParsedToolInvocation,
): Promise<ToolExecutionOutcome> {
  switch (inv.tool) {
    case 'search_fanqie_trends':
      return runSearchFanqie(ctx, inv.args);
    case 'inspect_reference_books':
      return runInspectReferenceBooks(ctx, inv.args);
    case 'check_titles_uniqueness':
      return runCheckTitles(ctx, inv.args);
    case 'load_writer_skills':
      return runLoadSkills(ctx, inv.args);
    case 'apply_project_skills':
      return runApplyProjectSkills(ctx, inv.args);
    case 'save_custom_skill':
      return runSaveCustomSkill(ctx, inv.args);
    case 'propose_project_settings':
      return runProposeSettings(ctx, inv.args);
  }
}

async function runSearchFanqie(
  ctx: AgentToolContext,
  args: Readonly<Record<string, unknown>>,
): Promise<ToolExecutionOutcome> {
  const channel = args.channel === 'female' ? 'female' : 'male';
  const keyword = typeof args.keyword === 'string' ? args.keyword.trim() : '';
  const res = await ctx.fanqie.fetchRanking({
    channel,
    rankType: 'hot',
    mode: keyword ? 'search' : 'ranking',
    ...(keyword ? { keyword } : {}),
    limit: 6,
  });
  const deconstructed = await ctx.storage.getDeconstructedBooks();
  const deconBookIds = new Set(deconstructed.map((b) => b.bookId));
  const items: ReferenceBookCardItem[] = res.books.slice(0, 5).map((b) => ({
    id: b.bookId,
    fanqieBookId: b.bookId,
    title: b.title,
    author: b.author,
    category: b.category,
    highlight: b.abstract.slice(0, 72) || b.tags.slice(0, 4).join(' · '),
    isDeconstructed: deconBookIds.has(b.bookId),
  }));
  return {
    ok: true,
    summary: `检索到 ${items.length} 本番茄热门对标书（数据源：${res.source === 'live-api' ? '实时榜单' : '本地快照'}）`,
    llmResultJson: JSON.stringify({ source: res.source, books: items }),
    ...(items.length > 0 ? { card: { kind: 'reference-books', items } } : {}),
  };
}

async function runInspectReferenceBooks(
  ctx: AgentToolContext,
  args: Readonly<Record<string, unknown>>,
): Promise<ToolExecutionOutcome> {
  let books: DeconstructedBook[] = await ctx.storage.getDeconstructedBooks();
  let failNote = '';
  const fanqieId = typeof args.deconstructFanqieBookId === 'string' ? args.deconstructFanqieBookId.trim() : '';
  if (fanqieId && !books.some((b) => b.bookId === fanqieId)) {
    const rankRes = await ctx.fanqie.fetchRanking({ channel: 'male', rankType: 'hot', limit: 20 });
    const found = rankRes.books.find((b) => b.bookId === fanqieId);
    if (found) {
      // 现拆要调 AI，没拆成不该让整轮对话报错：照实写进结果，对话接着用库里已有的书
      try {
        books = await ctx.storage.addDeconstructedBook(await ctx.fusion.deconstructBook({ book: found }));
      } catch (err) {
        failNote = `；「${found.title}」现拆没拆成（${err instanceof Error ? err.message : '原因不明'}）`;
      }
    }
  }
  const kw = typeof args.keyword === 'string' ? args.keyword.trim().toLowerCase() : '';
  const selectedIds = new Set(ctx.referenceBookIds);
  const filtered = books
    .filter(
      (b) =>
        selectedIds.has(b.id) ||
        !kw ||
        `${b.title} ${b.category} ${b.tags.join(' ')} ${b.coreHook}`.toLowerCase().includes(kw),
    )
    .slice(0, 5);
  const items: ReferenceBookCardItem[] = filtered.map((b) => ({
    id: b.id,
    fanqieBookId: b.bookId,
    title: b.title,
    author: b.author,
    category: b.category,
    highlight: `${b.coreHook}｜金手指：${b.goldenFingerPattern}`,
    isDeconstructed: true,
  }));
  return {
    ok: true,
    summary:
      (filtered.length > 0
        ? `已读取 ${filtered.length} 本拆书资产结构骨架`
        : '当前拆书库暂无匹配样本，可先搜番茄榜现拆或直接口述对标书') + failNote,
    llmResultJson: JSON.stringify(
      filtered.map((b) => ({
        id: b.id,
        title: b.title,
        category: b.category,
        coreHook: b.coreHook,
        goldenFingerPattern: b.goldenFingerPattern,
        protagonistArchetype: b.protagonistArchetype,
        pacingBeats: b.pacingBeats.slice(0, 3),
      })),
    ),
    ...(items.length > 0 ? { card: { kind: 'reference-books', items } } : {}),
  };
}

async function runCheckTitles(
  ctx: AgentToolContext,
  args: Readonly<Record<string, unknown>>,
): Promise<ToolExecutionOutcome> {
  const rawList = Array.isArray(args.candidates)
    ? args.candidates
    : Array.isArray(args.titles)
      ? args.titles
      : [];
  const parsedInputs: Array<{ readonly title: string; readonly angle: string }> = [];
  for (const entry of rawList.slice(0, 8)) {
    if (typeof entry === 'string' && entry.trim()) {
      parsedInputs.push({ title: formatBookBrackets(entry), angle: '爆款候选' });
    } else if (isRecord(entry) && typeof entry.title === 'string' && entry.title.trim()) {
      parsedInputs.push({
        title: formatBookBrackets(entry.title),
        angle: typeof entry.angle === 'string' && entry.angle.trim() ? entry.angle.trim() : '高点击卖点',
      });
    }
  }
  if (parsedInputs.length === 0) {
    return { ok: false, summary: '未提供待查重的候选书名', llmResultJson: '{"error":"candidates 为空"}' };
  }
  const reports = await ctx.titleCheck.checkTitlesBatch(parsedInputs.map((x) => x.title));
  const deconstructed = await ctx.storage.getDeconstructedBooks();
  const sourceTitles = deconstructed.map((b) => b.title);

  const items: TitleCandidateCardItem[] = parsedInputs.map((item, idx) => {
    const report = reports[idx];
    let leakWarn: string | undefined;
    for (const srcTitle of sourceTitles) {
      const leak = detectSourceTitleLeak(item.title, srcTitle);
      if (leak) {
        leakWarn = `疑似残留源书《${srcTitle}》专属词「${leak.leakedTerm}」，二创建议换词脱敏`;
        break;
      }
    }
    return {
      title: item.title,
      angle: item.angle,
      report,
      ...(leakWarn ? { sourceLeakWarning: leakWarn } : {}),
    };
  });
  const uniqueCount = items.filter((i) => i.report?.status === 'unique' && !i.sourceLeakWarning).length;
  return {
    ok: true,
    summary: `已完成 ${items.length} 个书名深度查重：${uniqueCount} 个全网唯一且无源书词泄漏`,
    llmResultJson: JSON.stringify(
      items.map((i) => ({
        title: i.title,
        angle: i.angle,
        status: i.report?.status,
        summary: i.report?.summary,
        sourceLeakWarning: i.sourceLeakWarning,
      })),
    ),
    card: { kind: 'title-candidates', items },
  };
}
