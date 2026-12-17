import type { ChapterBeat, DeconstructedBook, SourceChapterRef } from '../../../shared/types';
import type { BeatArchetype, BeatBlueprintTemplate } from './beatTypes';
import { buildArchetypeTemplatesA } from './archetypeTemplatesA';
import { buildArchetypeTemplatesB } from './archetypeTemplatesB';

export interface ExtendedChaptersOptions {
  readonly referenceBook?: DeconstructedBook;
  readonly fullBookReference?: boolean;
  readonly primaryMotif?: string;
  readonly secondaryMotif?: string;
}

const VOLUME_STAGE_NAMES: readonly string[] = [
  '第一卷 · 初入破局',
  '第二卷 · 试炼立威',
  '第三卷 · 暗流博弈',
  '第四卷 · 跨界跃迁',
  '第五卷 · 群雄逐鹿',
  '第六卷 · 秘境掀桌',
  '第七卷 · 格局重塑',
  '第八卷 · 幕后清算',
  '第九卷 · 巅峰争锋',
  '第十卷 · 终局收网',
];

const ARCHETYPE_RULES: ReadonlyArray<{
  readonly kind: BeatArchetype;
  readonly pattern: RegExp;
}> = [
  { kind: 'climax', pattern: /决战|终战|总攻|收网|大结局|终极|落幕|颠覆|清算|总爆发/ },
  { kind: 'trial', pattern: /考核|测试|大比|试炼|选拔|晋级|晋升|排名|积分|闯关|擂台|比试|竞赛/ },
  { kind: 'dungeon', pattern: /副本|秘境|禁区|遗迹|探索|迷宫|异域|任务|规则|守则|怪谈|凶宅|副本/ },
  { kind: 'auction', pattern: /拍卖|交易|黑市|宝库|商会|竞标|签单|收购|财富|暴富|分红|豪掷|捡漏|悬赏/ },
  { kind: 'ambush', pattern: /埋伏|追杀|围攻|暗算|危机|绝境|失控|异变|血战|死局|陷阱|围堵|刺杀|突袭/ },
  { kind: 'counter', pattern: /反杀|打脸|震慑|镇压|秒杀|碾压|立威|掀桌|审判|处刑|暴打|逆转|翻盘|破局/ },
  { kind: 'upgrade', pattern: /突破|觉醒|进化|蜕变|炼制|解锁|词条|升级|神通|功法|底牌|晋阶|成就|满级/ },
  { kind: 'mystery', pattern: /真相|秘密|线索|调查|诡异|异象|档案|幕后|身份|谜团|暗线|失踪|日记|疑云/ },
  { kind: 'ally', pattern: /结盟|合作|招揽|伙伴|重逢|护短|救人|班底|联手|同行|援手|投靠|知己/ },
  { kind: 'politics', pattern: /博弈|谈判|试探|宴会|鸿门|朝堂|宗门|高层|会议|布局|对峙|权谋|交易|算计/ },
  { kind: 'newmap', pattern: /出发|踏入|抵达|新地图|京城|内门|跨界|飞升|征程|启程|远行|入城|登顶/ },
];

const GENERAL_CYCLE: readonly BeatArchetype[] = [
  'politics',
  'trial',
  'upgrade',
  'mystery',
  'counter',
  'auction',
  'ambush',
  'ally',
  'dungeon',
  'newmap',
];

function classifyReferenceBeat(refTitle: string, chapterNo: number, totalCount: number): BeatArchetype {
  const cleaned = refTitle.trim();
  if (cleaned.length > 0) {
    for (const rule of ARCHETYPE_RULES) {
      if (rule.pattern.test(cleaned)) {
        return rule.kind;
      }
    }
  }
  if (chapterNo === totalCount || (chapterNo >= 10 && chapterNo % 25 === 0)) {
    return 'climax';
  }
  if (chapterNo > 10 && chapterNo % 25 === 1) {
    return 'newmap';
  }
  return GENERAL_CYCLE[(chapterNo - 4 + GENERAL_CYCLE.length) % GENERAL_CYCLE.length];
}

function buildArchetypeTemplates(
  genreLabel: string,
  motifA: string,
  motifB: string,
): Readonly<Record<BeatArchetype, BeatBlueprintTemplate>> {
  return {
    ...buildArchetypeTemplatesA(genreLabel, motifA, motifB),
    ...buildArchetypeTemplatesB(genreLabel, motifA),
  };
}

function resolveVolumePlan(
  targetCount: number,
  sourceChapters?: readonly SourceChapterRef[],
): string[] {
  const result: string[] = [];

  // 如果参考书有明确的多卷划分（至少 2 个不同卷名），严格对齐其换卷边界，但使用全新的原创卷名
  if (sourceChapters && sourceChapters.length > 0) {
    const distinctRawVolumes: string[] = [];
    const volumeIndexByRaw = new Map<string, number>();
    for (let i = 0; i < Math.min(targetCount, sourceChapters.length); i += 1) {
      const rawVol = (sourceChapters[i]?.volumeName ?? '').trim() || '默认卷';
      if (!volumeIndexByRaw.has(rawVol)) {
        volumeIndexByRaw.set(rawVol, distinctRawVolumes.length);
        distinctRawVolumes.push(rawVol);
      }
    }

    if (distinctRawVolumes.length >= 2) {
      for (let i = 0; i < targetCount; i += 1) {
        const ref = sourceChapters[i];
        if (ref) {
          const rawVol = (ref.volumeName ?? '').trim() || '默认卷';
          const vIdx = volumeIndexByRaw.get(rawVol) ?? 0;
          result.push(
            VOLUME_STAGE_NAMES[vIdx] ?? `第${vIdx + 1}卷 · 长线新篇`,
          );
        } else {
          const extraIdx = Math.floor(i / 30);
          result.push(VOLUME_STAGE_NAMES[extraIdx] ?? `第${extraIdx + 1}卷 · 长线新篇`);
        }
      }
      return result;
    }
  }

  // 单卷参考书或自定义长篇：按章节总量自动划出节奏清晰的分卷结构
  const volSize =
    targetCount <= 10 ? 10 : targetCount <= 30 ? 15 : targetCount <= 100 ? 25 : 40;
  for (let i = 0; i < targetCount; i += 1) {
    const vIdx = Math.floor(i / volSize);
    result.push(VOLUME_STAGE_NAMES[vIdx] ?? `第${vIdx + 1}卷 · 巅峰续章`);
  }
  return result;
}

export function buildExtendedChapters(
  baseThree: readonly ChapterBeat[],
  targetCount: number,
  genreLabel: string,
  _worldTitle: string,
  _gfSourceTitle: string,
  options?: ExtendedChaptersOptions,
): ChapterBeat[] {
  const safeTarget = Math.min(2000, Math.max(3, Math.floor(targetCount)));
  const refBook = options?.referenceBook;
  const sourceChapters = refBook?.sourceChapters;
  const volumePlan = resolveVolumePlan(safeTarget, sourceChapters);
  const motifA = (options?.primaryMotif ?? genreLabel).trim() || genreLabel;
  const motifB = (options?.secondaryMotif ?? motifA).trim() || motifA;
  const templates = buildArchetypeTemplates(genreLabel, motifA, motifB);

  const pickRefChapter = (chapterNo: number): SourceChapterRef | undefined => {
    if (!sourceChapters || sourceChapters.length === 0) {
      return undefined;
    }
    if (options?.fullBookReference || sourceChapters.length >= safeTarget) {
      return sourceChapters[chapterNo - 1];
    }
    const mappedIdx = Math.min(
      sourceChapters.length - 1,
      Math.round(((chapterNo - 1) / Math.max(1, safeTarget - 1)) * (sourceChapters.length - 1)),
    );
    return sourceChapters[mappedIdx];
  };

  const formatReferenceHint = (
    chapterNo: number,
    refCh: SourceChapterRef | undefined,
    beatLabel: string,
  ): string | undefined => {
    if (!refBook) {
      return undefined;
    }
    const progressPct = Math.max(1, Math.min(100, Math.round((chapterNo / safeTarget) * 100)));
    if (refCh) {
      return `对标参考书第 ${refCh.order} 章结构节拍（${beatLabel} · 全书进度 ${progressPct}%）`;
    }
    if (options?.fullBookReference) {
      return `按参考书全书长线节奏排布（${beatLabel} · 全书进度 ${progressPct}%）`;
    }
    return undefined;
  };

  const result: ChapterBeat[] = baseThree.slice(0, 3).map((ch, idx) => {
    const chNo = idx + 1;
    const refCh = pickRefChapter(chNo);
    const openingLabel =
      chNo === 1 ? '黄金开局钩子' : chNo === 2 ? '核心底牌实证' : '首轮高潮立威';
    const refHint = formatReferenceHint(chNo, refCh, openingLabel);
    return {
      ...ch,
      chapterNo: chNo,
      volumeName: ch.volumeName ?? volumePlan[idx] ?? VOLUME_STAGE_NAMES[0],
      ...(refHint ? { referenceHint: refHint } : {}),
    };
  });

  if (safeTarget <= 3) {
    return result;
  }

  for (let chNo = 4; chNo <= safeTarget; chNo += 1) {
    const refCh = pickRefChapter(chNo);
    const archetype = classifyReferenceBeat(refCh?.title ?? '', chNo, safeTarget);
    const pack = templates[archetype];
    const variantIdx = (chNo - 4 + Math.floor((chNo - 1) / 10)) % pack.titles.length;
    const rawTitle = pack.titles[variantIdx];
    const volumeName = volumePlan[chNo - 1] ?? VOLUME_STAGE_NAMES[0];
    const refHint = formatReferenceHint(chNo, refCh, pack.label);

    result.push({
      chapterNo: chNo,
      title: `第${chNo}章：${rawTitle}`,
      volumeName,
      ...(refHint ? { referenceHint: refHint } : {}),
      hook: pack.hooks[variantIdx],
      conflict: pack.conflicts[variantIdx],
      payoff: pack.payoffs[variantIdx],
      memeLine: pack.memeLines[variantIdx],
    });
  }

  return result;
}
