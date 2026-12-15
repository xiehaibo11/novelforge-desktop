import type {
  DeconstructedBook,
  FusionElementMapping,
  FusionGenreFocus,
  FusionMatrixRow,
  FusionWeights,
} from '../../../shared/types';

export function describeDominantWeights(weights: FusionWeights): string {
  const ranked = [
    { key: '世界观设定', value: weights.worldBuilding },
    { key: '金手指机制', value: weights.goldenFinger },
    { key: '爽点节奏', value: weights.pacingAndCoolPoints },
    { key: '搞笑玩梗密度', value: weights.comedyAndMemes },
  ].sort((a, b) => b.value - a.value);
  return `${ranked[0].key}（${ranked[0].value}%）+ ${ranked[1].key}（${ranked[1].value}%）`;
}

function scoreGenreSignals(
  text: string,
): Array<{ genre: Exclude<FusionGenreFocus, 'auto' | 'free-mix'>; score: number }> {
  const detectors: ReadonlyArray<{
    readonly genre: Exclude<FusionGenreFocus, 'auto' | 'free-mix'>;
    readonly regex: RegExp;
  }> = [
    {
      genre: 'suspense',
      regex: /规则怪谈|诡异|灵异|恐怖|骇夜|惊悚|无限流|丧尸|克苏鲁|鬼怪|凶宅|禁区/g,
    },
    {
      genre: 'romance',
      regex: /现言|古言|宫斗|宅斗|豪门|霸总|甜宠|快穿|女频|女主|王爷|夫人|嫡女|娘娘|虐文|离婚|白莲花/g,
    },
    {
      genre: 'history',
      regex: /历史|大宋|大明|大唐|三国|朝堂|皇帝|节度使|科举|谋士|造反|战国|年代|七零|八零|种田/g,
    },
    {
      genre: 'scifi',
      regex: /科幻|末世|废土|星际|机甲|赛博|游戏入侵|网游|游戏|挖矿|副本|数据化|第四天灾|词条/g,
    },
    {
      genre: 'urban',
      regex: /都市|高武|神豪|福布斯|商战|首富|暴富|灵气复苏|异能|觉醒|职场|毕业|创业|神医|鉴宝|赘婿|战神/g,
    },
    {
      genre: 'xuanhuan',
      regex: /玄幻|修仙|宗门|炼丹|仙侠|剑修|筑基|元婴|天道|飞升|神通|野神|香火|东方玄幻/g,
    },
    {
      genre: 'coder-isekai',
      regex: /程序员|代码|Bug|PR|热更|源码|屎山|空指针|内存|架构师|调试终端/g,
    },
  ];
  return detectors.map((d) => ({
    genre: d.genre,
    score: (text.match(d.regex) ?? []).length,
  }));
}

export function resolveGenreFocus(
  requested: FusionGenreFocus | undefined,
  projectCorpus: string,
  sourceCorpus: string,
  sourceDrivenOnly: boolean,
): Exclude<FusionGenreFocus, 'auto'> {
  if (requested && requested !== 'auto') {
    return requested;
  }
  const sourceScores = scoreGenreSignals(sourceCorpus);
  const projectScores = sourceDrivenOnly ? [] : scoreGenreSignals(projectCorpus);

  if (sourceDrivenOnly) {
    const ranked = [...sourceScores].sort((a, b) => b.score - a.score);
    // 若所选多本拆书横跨两个显著不同题材（如都市商战 + 游戏穿越），自动进入 free-mix 自由跨界融合
    if (ranked[0].score > 0 && ranked[1].score > 0 && ranked[0].genre !== 'coder-isekai') {
      if (ranked[1].score >= Math.ceil(ranked[0].score * 0.6)) {
        return 'free-mix';
      }
    }
    if (ranked[0].score > 0) {
      return ranked[0].genre;
    }
    return 'free-mix';
  }

  let bestGenre: Exclude<FusionGenreFocus, 'auto'> = 'free-mix';
  let bestScore = 0;

  for (let i = 0; i < sourceScores.length; i += 1) {
    const pScore = projectScores[i]?.score ?? 0;
    const sScore = sourceScores[i].score;
    const combinedScore = pScore * 3 + sScore;
    if (combinedScore > bestScore) {
      bestScore = combinedScore;
      bestGenre = sourceScores[i].genre;
    }
  }
  return bestGenre;
}

export function pickMappedSource(
  sources: readonly DeconstructedBook[],
  preferredId: string | undefined,
  fallbackIndex: number,
): DeconstructedBook | undefined {
  if (sources.length === 0) {
    return undefined;
  }
  if (preferredId) {
    const found = sources.find((s) => s.id === preferredId || s.bookId === preferredId);
    if (found) {
      return found;
    }
  }
  return sources[fallbackIndex % sources.length];
}

export function buildFusionMatrix(
  sources: readonly DeconstructedBook[],
  weights: FusionWeights,
  mapping?: FusionElementMapping,
): FusionMatrixRow[] {
  const worldSrc = pickMappedSource(sources, mapping?.worldSourceId, 0);
  const gfSrc = pickMappedSource(sources, mapping?.goldenFingerSourceId, 1);
  const pacingSrc = pickMappedSource(sources, mapping?.pacingSourceId, 2);
  const comedySrc = pickMappedSource(sources, mapping?.comedySourceId, 3);

  return [
    {
      dimension: '世界观与核心冲突',
      sourceTitle: worldSrc ? worldSrc.title : '自主原创设定',
      extractedTrait: worldSrc ? worldSrc.coreHook : '按当前项目梗概原创构建高概念世界法则',
      weight: weights.worldBuilding,
    },
    {
      dimension: '金手指与成长闭环',
      sourceTitle: gfSrc ? gfSrc.title : '自主原创外挂',
      extractedTrait: gfSrc ? gfSrc.goldenFingerPattern : '即时量化反馈型外挂与清晰升级阶梯',
      weight: weights.goldenFinger,
    },
    {
      dimension: '爽点节奏与章末钩子',
      sourceTitle: pacingSrc ? pacingSrc.title : '番茄黄金三章公式',
      extractedTrait:
        pacingSrc?.pacingBeats[0] ?? '开篇 300 字内直入高冲突现场并兑现首个爽点',
      weight: weights.pacingAndCoolPoints,
    },
    {
      dimension: '人设反差与对话玩梗',
      sourceTitle: comedySrc ? comedySrc.title : '强反差主角模板',
      extractedTrait:
        comedySrc?.comedyAndMemeTechniques[0] ??
        comedySrc?.protagonistArchetype ??
        '短平快微动作穿插 + 高密反差台词',
      weight: weights.comedyAndMemes,
    },
  ];
}
