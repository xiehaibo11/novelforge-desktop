import type {
  DeconstructedBook,
  FusionBlueprint,
  FusionGenreFocus,
  WriterFusionDna,
} from '../../../shared/types';

export const BLUEPRINT_GENRE_STYLE_MAP: Readonly<Record<FusionGenreFocus, readonly string[]>> = {
  auto: ['强钩子', '快节奏', '高密爽点'],
  'free-mix': ['跨界混搭', '反套路', '强代入'],
  'coder-isekai': ['穿书热更', '玩梗吐槽', '反差爽文'],
  xuanhuan: ['玄幻升级', '杀伐果断', '底牌反杀'],
  urban: ['都市脑洞', '打脸爽文', '快节奏'],
  suspense: ['规则怪谈', '智斗破局', '强悬念'],
  history: ['权谋争霸', '信息差破局', '群像博弈'],
  scifi: ['规则异变', '数据化进化', '高能反转'],
  romance: ['双强拉扯', '反套路甜爽', '高能对白'],
};

export function deriveStylesFromBlueprint(blueprint: FusionBlueprint): string[] {
  const bucket = new Set<string>();
  if (Array.isArray(blueprint.stylesApplied)) {
    for (const tag of blueprint.stylesApplied) {
      const cleaned = tag.trim();
      if (cleaned.length > 0) {
        bucket.add(cleaned);
      }
      if (bucket.size >= 5) {
        return Array.from(bucket).slice(0, 5);
      }
    }
  }
  const genreStyles =
    BLUEPRINT_GENRE_STYLE_MAP[blueprint.genreApplied ?? 'free-mix'] ??
    BLUEPRINT_GENRE_STYLE_MAP['free-mix'];
  for (const tag of genreStyles) {
    bucket.add(tag);
  }
  const topAngle = blueprint.recommendedTitles[0]?.angle?.trim() ?? '';
  for (const piece of topAngle.split(/[+＋/、\s]+/)) {
    const cleaned = piece.trim();
    if (cleaned.length >= 2 && cleaned.length <= 10) {
      bucket.add(cleaned);
    }
    if (bucket.size >= 5) {
      break;
    }
  }
  return Array.from(bucket).slice(0, 5);
}

export function stripBlueprintSpecLabels(text: string): string {
  return text
    .replace(/【[^】]*(?:权重|底层规则|世界观|核心世界规则|跨界原创)[^】]*】/g, '')
    .replace(/（(?:世界观|金手指|节奏|爽点|玩梗)?权重\s*\d+%）/g, '')
    .replace(/•\s*(?:核心机制参考|融合强化|性格基底参考|融合反差)《[^》]+》[：:]/g, '')
    .replace(/《[^》]+》/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildProjectFusionDna(
  blueprint: FusionBlueprint,
  allBooks: readonly DeconstructedBook[],
): WriterFusionDna {
  const idSet = new Set(blueprint.sourceBookIds ?? []);
  const normTitleSet = new Set(
    blueprint.sourceBookTitles.map((t) => t.replace(/^《|》$/g, '').trim()).filter(Boolean),
  );
  const matchedBooks =
    idSet.size > 0
      ? allBooks.filter((b) => idSet.has(b.id) || idSet.has(b.bookId))
      : allBooks.filter((b) => normTitleSet.has(b.title.replace(/^《|》$/g, '').trim()));

  const fusionTraits: string[] = [];
  for (const row of blueprint.fusionMatrix ?? []) {
    const cleaned = stripBlueprintSpecLabels(row.extractedTrait);
    if (cleaned.length >= 6) {
      fusionTraits.push(cleaned.slice(0, 120));
    }
  }
  for (const b of matchedBooks) {
    if (fusionTraits.length >= 6) break;
    const cleaned = stripBlueprintSpecLabels(b.coreHook);
    if (cleaned.length >= 6 && !fusionTraits.includes(cleaned)) {
      fusionTraits.push(cleaned.slice(0, 120));
    }
  }

  const pacingGuidance = matchedBooks
    .flatMap((b) => b.pacingBeats.slice(-2))
    .map((p) => stripBlueprintSpecLabels(p))
    .filter((p) => p.length > 0)
    .slice(0, 4);

  const dialogueStyleGuide = [
    ...blueprint.dialogueStyleGuide.slice(0, 3),
    ...matchedBooks.flatMap((b) => b.comedyAndMemeTechniques.slice(0, 1)),
  ]
    .map((line) => stripBlueprintSpecLabels(line))
    .filter((line) => line.length > 0)
    .slice(0, 4);

  const cleanWorldRule = stripBlueprintSpecLabels(blueprint.worldRule).slice(0, 420);
  const cleanGoldenFinger = stripBlueprintSpecLabels(blueprint.goldenFinger).slice(0, 420);

  return {
    blueprintId: blueprint.id,
    sourceBookIds:
      blueprint.sourceBookIds && blueprint.sourceBookIds.length > 0
        ? [...blueprint.sourceBookIds]
        : matchedBooks.map((b) => b.id),
    sourceTitles: [...blueprint.sourceBookTitles],
    ...(cleanWorldRule ? { worldRule: cleanWorldRule } : {}),
    ...(cleanGoldenFinger ? { goldenFinger: cleanGoldenFinger } : {}),
    ...(dialogueStyleGuide.length > 0 ? { dialogueStyleGuide } : {}),
    fusionTraits: fusionTraits.slice(0, 6),
    ...(pacingGuidance.length > 0 ? { pacingGuidance } : {}),
  };
}
