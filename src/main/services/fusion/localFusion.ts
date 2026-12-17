import type { ChapterBeat, DeconstructedBook, FusionBlueprint, FusionRequest, TitleIdea } from '../../../shared/types';
import { buildExtendedChapters } from './extendedChapters';
import { buildFusionMatrix, describeDominantWeights, pickMappedSource, resolveGenreFocus } from './fusionMatrix';
import { buildGenreBlueprintPack } from './genreBlueprint';
import { extractDynamicTitleContext } from './titleContext';
import { buildDynamicTitlesFromContext } from './titleIdeas';
import { CODER_SIGNAL_REGEX, isStarterCoderProject } from './titleTokens';
import { clamp, cleanBookName, isRecord } from './utils';

export function buildLocalFusion(
  req: FusionRequest,
  sources: DeconstructedBook[],
  warning?: string,
): FusionBlueprint {
  const rawProjectTitle = req.projectTitle.trim();
  const rawPremise = req.premise.trim();
  const sourcesHaveCoder = sources.some((s) =>
    CODER_SIGNAL_REGEX.test(`${s.title} ${s.category} ${s.tags.join(' ')} ${s.coreHook}`),
  );
  const starterBiasDetected =
    sources.length > 0 &&
    !sourcesHaveCoder &&
    isStarterCoderProject(rawProjectTitle, rawPremise);
  const effectiveSourceDriven = Boolean(req.sourceDrivenOnly) || starterBiasDetected;

  const styles = req.styles.map((s) => s.trim()).filter((s) => s.length > 0);
  const weights = req.weights;
  const referenceBook =
    (req.referenceBookId
      ? sources.find((s) => s.id === req.referenceBookId || s.bookId === req.referenceBookId)
      : undefined) ??
    sources.find((s) => (s.sourceChapterCount ?? s.sourceChapters?.length ?? 0) > 0) ??
    sources[0];
  const isFullBookRef = Boolean(req.fullBookReference);
  const inferredBookCount =
    referenceBook?.sourceChapterCount ?? referenceBook?.sourceChapters?.length;
  const targetChapterCount = isFullBookRef
    ? clamp(inferredBookCount ?? req.chapterCount ?? 30, 3, 2000)
    : clamp(req.chapterCount ?? 3, 3, 2000);

  const sourceCorpus = sources
    .map((s) => `${s.title} ${s.category} ${s.tags.join(' ')} ${s.coreHook}`)
    .join(' ');
  const projectCorpus = effectiveSourceDriven
    ? ''
    : `${rawProjectTitle} ${rawPremise} ${styles.join(' ')}`;

  const resolvedGenre = resolveGenreFocus(
    req.genreFocus,
    projectCorpus,
    sourceCorpus,
    effectiveSourceDriven,
  );

  const sourceBookTitles =
    sources.length > 0 ? sources.map((s) => s.title) : [`自主原创基底（${resolvedGenre}）`];
  const combinedSourceTags = Array.from(
    new Set(sources.flatMap((s) => [s.category, ...s.tags])),
  )
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
    .slice(0, 8);

  const effectivePremise = effectiveSourceDriven
    ? sources
        .map((s) => `《${cleanBookName(s.title)}》（${s.category}）：${s.coreHook}`)
        .join('；')
    : rawPremise ||
      (sources.length > 0
        ? sources
            .map((s) => `《${cleanBookName(s.title)}》（${s.category}）：${s.coreHook}`)
            .join('；')
        : '围绕主角核心底牌与阶层跃迁展开高张力原创故事');

  const titleCtx = extractDynamicTitleContext(
    effectivePremise,
    combinedSourceTags,
    styles,
    sources,
    sources.map((s) => s.title),
  );

  const fusionMatrix = buildFusionMatrix(sources, weights, req.elementMapping);
  const worldSrc = pickMappedSource(sources, req.elementMapping?.worldSourceId, 0);
  const gfSrc = pickMappedSource(sources, req.elementMapping?.goldenFingerSourceId, 1);
  const comedySrc = pickMappedSource(sources, req.elementMapping?.comedySourceId, 3);

  const pack = buildGenreBlueprintPack(
    resolvedGenre,
    weights,
    worldSrc,
    gfSrc,
    comedySrc,
    titleCtx,
  );

  const recommendedTitles = buildDynamicTitlesFromContext(
    titleCtx,
    6,
    Math.floor(Date.now() / 1000) % 97,
  );

  const dominantAxis = describeDominantWeights(weights);
  const firstSource = sources[0];
  const secondSource = sources[1];
  const displayProjectTitle = effectiveSourceDriven
    ? cleanBookName(recommendedTitles[0]?.title ?? titleCtx.primaryMotif)
    : cleanBookName(rawProjectTitle || recommendedTitles[0]?.title || titleCtx.primaryMotif);

  const logline =
    sources.length >= 2
      ? `【${pack.genreLabel}】融合《${cleanBookName(firstSource.title)}》（${firstSource.category}）与《${cleanBookName(secondSource.title)}》（${secondSource.category}）的核心基因${isFullBookRef && referenceBook ? `，并以《${cleanBookName(referenceBook.title)}》全书 ${targetChapterCount} 章结构为节奏蓝本` : ''}，以「${dominantAxis}」为主轴，围绕「${titleCtx.primaryMotif} × ${titleCtx.secondaryMotif}」展开全新原创故事。`
      : sources.length === 1
        ? `【${pack.genreLabel}】以《${cleanBookName(firstSource.title)}》（${firstSource.category}）${isFullBookRef ? `整书 ${targetChapterCount} 章完整结构` : '结构拆解'}为参考，结合「${dominantAxis}」权重，提炼「${titleCtx.primaryMotif}」核心张力并全原创重构新局。`
        : `【${pack.genreLabel}】围绕《${displayProjectTitle}》与「${dominantAxis}」高配权重打造：${effectivePremise.slice(0, 130)}${effectivePremise.length > 130 ? '……' : ''}`;

  const sourceMemeTips = sources
    .flatMap((s) => s.comedyAndMemeTechniques)
    .slice(0, 2);

  const dialogueStyleGuide: string[] = [
    pack.dialogueLead,
    '【动作穿插法则】禁用“沉声喝道/从容不迫地说道”，改用具体微动作与物件细节带出人物情绪。',
    '【强节奏张力】紧张对峙后迅速给出反转动作或一针见血的短句，避免冗长解释说明。',
    ...sourceMemeTips,
  ];

  const chapters = buildExtendedChapters(
    pack.baseChapters,
    targetChapterCount,
    pack.genreLabel,
    displayProjectTitle,
    gfSrc ? cleanBookName(gfSrc.title) : '',
    {
      referenceBook,
      fullBookReference: isFullBookRef,
      primaryMotif: titleCtx.primaryMotif,
      secondaryMotif: titleCtx.secondaryMotif,
    },
  );

  return {
    id: `fusion-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    mode: 'local',
    genreApplied: resolvedGenre,
    sourceBookIds: sources.map((s) => s.id),
    stylesApplied: styles,
    sourceDrivenOnly: effectiveSourceDriven,
    ...(isFullBookRef ? { fullBookReference: true } : {}),
    ...(referenceBook ? { referenceBookTitle: referenceBook.title } : {}),
    totalPlannedChapters: chapters.length,
    sourceBookTitles,
    fusionMatrix,
    recommendedTitles,
    logline,
    worldRule: pack.worldRule,
    goldenFinger: pack.goldenFinger,
    protagonistCard: pack.protagonistCard,
    dialogueStyleGuide,
    goldenThreeChapters: chapters,
    openingSample: pack.openingSample,
    ...(warning !== undefined ? { warning } : {}),
  };
}

export function parseLlmTitleIdeas(raw: unknown): TitleIdea[] | null {
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw.titles)
      ? raw.titles
      : null;
  if (!list) {
    return null;
  }
  const results: TitleIdea[] = [];
  for (let i = 0; i < list.length; i += 1) {
    const entry = list[i];
    if (!isRecord(entry) || typeof entry.title !== 'string' || entry.title.trim().length === 0) {
      continue;
    }
    const rawScore = typeof entry.hookScore === 'number' ? entry.hookScore : 90;
    results.push({
      id: `title-llm-${Date.now()}-${i + 1}`,
      title: entry.title.trim(),
      angle: typeof entry.angle === 'string' && entry.angle.trim().length > 0 ? entry.angle.trim() : 'LLM 爆款创意',
      hookScore: clamp(rawScore, 60, 99),
      reason:
        typeof entry.reason === 'string' && entry.reason.trim().length > 0
          ? entry.reason.trim()
          : '结合核心脑洞与番茄高点击句式生成。',
    });
  }
  return results.length > 0 ? results : null;
}

export function parseLlmChapterBeats(raw: unknown, fallback: ChapterBeat[]): ChapterBeat[] {
  if (!Array.isArray(raw) || raw.length < 3) {
    return fallback;
  }
  const targetLen = fallback.length;
  const parsed: ChapterBeat[] = [];
  for (let i = 0; i < targetLen; i += 1) {
    const item = raw[i];
    const fb = fallback[i];
    if (!isRecord(item)) {
      parsed.push(fb);
      continue;
    }
    parsed.push({
      chapterNo: i + 1,
      title: typeof item.title === 'string' && item.title.trim().length > 0 ? item.title.trim() : fb.title,
      ...(fb.volumeName ? { volumeName: fb.volumeName } : {}),
      ...(fb.referenceHint ? { referenceHint: fb.referenceHint } : {}),
      hook: typeof item.hook === 'string' && item.hook.trim().length > 0 ? item.hook.trim() : fb.hook,
      conflict:
        typeof item.conflict === 'string' && item.conflict.trim().length > 0
          ? item.conflict.trim()
          : fb.conflict,
      payoff:
        typeof item.payoff === 'string' && item.payoff.trim().length > 0 ? item.payoff.trim() : fb.payoff,
      memeLine:
        typeof item.memeLine === 'string' && item.memeLine.trim().length > 0
          ? item.memeLine.trim()
          : fb.memeLine,
    });
  }
  return parsed;
}
