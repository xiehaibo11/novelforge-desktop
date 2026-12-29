// 本地离线立项向导（无 LLM 或接口异常降级路径）：真实联动本地查重、拆书库与离线模板生成流式回复与交互卡片。
import type {
  DeconstructedBook,
  DerivativeSubMode,
  NovelProject,
  ProjectChatCard,
  ProjectChatMessage,
  ProjectChatToolTrace,
  ProjectCreationMode,
  ProjectSettingProposal,
  TitleCandidateCardItem,
  WriterSkillModule,
} from '../../../shared/types';
import { detectSourceTitleLeak, type TitleCheckService } from '../titleCheckService';
import { FANTASY_KIT, LOCAL_GENRE_KITS, type LocalGenreKit } from './localWizardKits';

const TITLES_PER_TURN = 5;

export interface LocalWizardParams {
  readonly userMessage: string;
  /** 本轮之前的对话：用于沿用作者先前说过的构想，并避免重复推荐同一批书名 */
  readonly history: readonly ProjectChatMessage[];
  readonly project: NovelProject;
  readonly creationMode: ProjectCreationMode;
  readonly derivativeSubMode: DerivativeSubMode;
  readonly referenceBooks: readonly DeconstructedBook[];
  readonly referenceSnippet: string;
  readonly loadedSkills: readonly WriterSkillModule[];
  readonly titleCheck: TitleCheckService;
  readonly fallbackReason?: string;
  readonly onDelta?: (delta: string) => void;
}

export interface LocalWizardOutput {
  readonly content: string;
  readonly cards: readonly ProjectChatCard[];
  readonly toolTraces: readonly ProjectChatToolTrace[];
  readonly suggestions: readonly string[];
}

export async function runLocalIdeationWizard(params: LocalWizardParams): Promise<LocalWizardOutput> {
  const text = params.userMessage.trim();
  const isDerivative = params.creationMode === 'derivative';
  const refBook = params.referenceBooks[0];
  const { idea, kit, genre } = resolveIdeaAndKit(text, params.history, params.project.styles, refBook);

  // 挑选本题材候选书名并执行真实查重 + 源书词防泄漏检测
  const candidateSeeds = pickCandidateTitles(kit, params.history);
  const reports = await params.titleCheck.checkTitlesBatch(candidateSeeds.map((c) => c.title));
  const titleItems: TitleCandidateCardItem[] = candidateSeeds.map((c, idx) => {
    let leakWarn: string | undefined;
    for (const b of params.referenceBooks) {
      const leak = detectSourceTitleLeak(c.title, b.title);
      if (leak) {
        leakWarn = `疑似包含源书《${b.title}》专属词「${leak.leakedTerm}」，建议替换`;
        break;
      }
    }
    return {
      title: c.title,
      angle: c.angle,
      report: reports[idx],
      ...(leakWarn ? { sourceLeakWarning: leakWarn } : {}),
    };
  });

  const bestTitle =
    titleItems.find((i) => i.report?.status === 'unique' && !i.sourceLeakWarning)?.title ??
    titleItems[0]?.title ??
    '《万象破局录》';

  const proposal = buildLocalProposal({
    bestTitle,
    kit,
    genre,
    idea,
    isDerivative,
    derivativeSubMode: params.derivativeSubMode,
    refBook,
    referenceSnippet: params.referenceSnippet,
    loadedSkills: params.loadedSkills,
  });

  const headerHint = params.fallbackReason
    ? `> 当前采用本地立项引擎（${params.fallbackReason}），已为你联动本地书名查重与创作技能库完成方案推演。\n\n`
    : '> 当前未配置在线大模型，已启用**本地立项引导引擎**（可在「主题与接口设置」连接模型解锁深度自由对话）。\n\n';

  const modeLine = isDerivative
    ? refBook
      ? `我已结合对标拆书**《${refBook.title}》**的核心钩子（*${refBook.coreHook}*），按**二创换壳防撞车法则**为你做了世界观与专有名词脱敏重构：`
      : '我已按**二次创作换壳脱敏规范**，为你提炼了一套保留高爽情绪骨架、彻底置换表层包装的二创开书方案：'
    : `围绕**「${genre}」**方向，我结合**新手爆款立项五步法**与**开篇黄金三章**技能，为你设计了高反差开局与候选书名：`;

  const replyText = [
    headerHint + modeLine,
    `1. **开篇切入点**：${kit.chapters[0]?.outline ?? ''}`,
    `2. **书名全网查重**：已为你挑出 ${titleItems.length} 个候选书名并完成查重（下方卡片可直接点选采用，推荐优先选用 **${bestTitle}**）。`,
    `3. **一键立项就绪**：下方已附上完整设定提案卡（含首批角色与黄金三章细纲），你可以点击**「填入左侧项目卡预览」**先看效果，或点**「以此新建独立新书并去写第 1 章」**直接开写！`,
  ].join('\n\n');

  if (params.onDelta) {
    for (let i = 0; i < replyText.length; i += 18) {
      params.onDelta(replyText.slice(i, i + 18));
      await new Promise<void>((r) => setTimeout(r, 10));
    }
  }

  const toolTraces: ProjectChatToolTrace[] = [
    {
      callId: `local-title-${Date.now()}`,
      toolName: 'check_titles_uniqueness',
      status: 'success',
      summary: `已完成 ${titleItems.length} 个候选书名查重与防撞名校验`,
    },
    {
      callId: `local-prop-${Date.now()}`,
      toolName: 'propose_project_settings',
      status: 'success',
      summary: `已生成《${bestTitle.replace(/^《|》$/g, '')}》立项设定提案卡`,
    },
  ];

  const suggestions = isDerivative
    ? [
        '把世界观再换壳得更彻底一点，避开修仙老套路',
        '帮我走穿书反派自救视角重新设计金手指',
        `再换 ${TITLES_PER_TURN} 个书名`,
      ]
    : [
        `再换 ${TITLES_PER_TURN} 个书名`,
        ...LOCAL_GENRE_KITS.filter((k) => k !== kit)
          .slice(1, 3)
          .map((k) => `换成${k.genre}题材重做一版设定`),
      ];

  return {
    content: replyText,
    cards: [
      { kind: 'title-candidates', items: titleItems },
      { kind: 'project-proposal', proposal },
    ],
    toolTraces,
    suggestions,
  };
}

/** 去掉「请帮我…/起 5 个书名/生成立项卡」这类指令分句，只留下作者真正的故事构想 */
export function extractStoryIdea(text: string): string {
  const command =
    /请|帮我|给我|生成|查重|书名|推荐|再换|换成|改成|细化|调用|调取|检索|热榜|提案|立项|工具|技能|拆书|新手|没想好/;
  return text
    .split(/[，,。；;！!？?\n]/)
    .map((clause) => clause.trim())
    .filter((clause) => clause.length > 0 && !command.test(clause))
    .join('，')
    .replace(/^我?(?:还是)?想(?:要)?(?:写|看)?(?:一本|一部|一个|本|个)?/, '')
    .slice(0, 80);
}

function resolveIdeaAndKit(
  text: string,
  history: readonly ProjectChatMessage[],
  styles: readonly string[],
  refBook?: DeconstructedBook,
): { readonly idea: string; readonly kit: LocalGenreKit; readonly genre: string } {
  // 作者明确说「换成 XX 题材」时，旧构想不再适用
  const switching = /^换(?:成|个).*题材/.test(text);
  const pastUserTexts = history.filter((m) => m.role === 'user').map((m) => m.content).reverse();
  const ideas = switching ? [] : [text, ...pastUserTexts].map(extractStoryIdea).filter((i) => i.length > 0);
  for (const source of [...ideas, text, refBook?.category ?? '', styles.join(' ')]) {
    for (const kit of LOCAL_GENRE_KITS) {
      const hit = kit.match.exec(source)?.[0];
      if (hit) return { idea: ideas[0] ?? '', kit, genre: hit };
    }
  }
  return { idea: ideas[0] ?? '', kit: FANTASY_KIT, genre: FANTASY_KIT.genre };
}

function pickCandidateTitles(
  kit: LocalGenreKit,
  history: readonly ProjectChatMessage[],
): Array<{ title: string; angle: string }> {
  const shown = new Set(
    history.flatMap((m) =>
      (m.cards ?? []).flatMap((c) => (c.kind === 'title-candidates' ? c.items.map((i) => i.title) : [])),
    ),
  );
  const pool = kit.titles.map(([title, angle]) => ({ title, angle }));
  // 没推荐过的排前面；书名池用完后从头再来
  return [...pool.filter((t) => !shown.has(t.title)), ...pool.filter((t) => shown.has(t.title))].slice(
    0,
    TITLES_PER_TURN,
  );
}

function buildLocalProposal(params: {
  readonly bestTitle: string;
  readonly kit: LocalGenreKit;
  readonly genre: string;
  readonly idea: string;
  readonly isDerivative: boolean;
  readonly derivativeSubMode: DerivativeSubMode;
  readonly refBook?: DeconstructedBook;
  readonly referenceSnippet: string;
  readonly loadedSkills: readonly WriterSkillModule[];
}): ProjectSettingProposal {
  const { kit, refBook } = params;
  const refNote = refBook
    ? `脱胎于对标书《${refBook.title}》的快节奏压迫结构并完成全面世界观换壳：`
    : params.referenceSnippet.trim()
      ? '基于参考片段提炼核心冲突并做原创换壳重构：'
      : '';
  return {
    creationMode: params.isDerivative ? 'derivative' : 'original',
    ...(params.isDerivative ? { derivativeSubMode: params.derivativeSubMode } : {}),
    title: params.bestTitle,
    subtitle: `${params.isDerivative ? '爆款骨架换壳重构' : '零基础开局'} · ${params.genre}连载`,
    targetPlatform: 'fanqie',
    styles: Array.from(new Set([params.genre, ...kit.styles])),
    premise: `${refNote}${params.idea ? `${params.idea}。` : ''}${kit.premise}`,
    goldenFinger: kit.goldenFinger,
    recommendedSkillIds: params.loadedSkills.map((s) => s.id),
    ...(refBook ? { sourceBookIds: [refBook.id], sourceBookTitles: [refBook.title] } : {}),
    starterCharacters: kit.characters,
    starterChapters: kit.chapters,
  };
}
