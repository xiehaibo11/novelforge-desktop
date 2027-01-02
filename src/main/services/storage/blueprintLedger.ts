import type {
  ChapterItem,
  FusionBlueprint,
  NovelProject,
  StoryLedger,
} from '../../../shared/types';
import { extractTitleLocationAndKeywords } from '../writerQualityHelpers';
import { stripBlueprintSpecLabels } from './blueprintDna';

export function buildDefaultLedgerForProject(
  project: NovelProject,
  chapters: readonly ChapterItem[],
): StoryLedger {
  const firstCh = chapters[0];
  const anchors = firstCh
    ? extractTitleLocationAndKeywords(firstCh.title, firstCh.outlineHook)
    : { primaryLocation: '', locations: [], keywords: [] };
  return {
    currentTimeLocation: anchors.primaryLocation || '',
    protagonistState: project.goldenFinger.trim()
      ? `持有核心金手指：${project.goldenFinger.trim().slice(0, 72)}`
      : '',
    inventory: project.goldenFinger.trim() ? [project.goldenFinger.trim().slice(0, 28)] : [],
    worldRules: project.premise.trim() ? [project.premise.trim().slice(0, 120)] : [],
    styleSample: '',
    chapterEvents: chapters
      .filter((ch) => ch.chapterSummary && ch.chapterSummary.trim().length > 0)
      .slice(-24)
      .map((ch) => ({
        chapterNo: ch.chapterNo,
        title: ch.title,
        summary: ch.chapterSummary ?? '',
        location: ch.sceneBeats?.[0]?.location ?? '',
        keyChanges: [],
      })),
    updatedAt: new Date().toISOString(),
  };
}

export function buildLedgerFromBlueprint(
  blueprint: FusionBlueprint,
  chapters: readonly ChapterItem[],
  now: string,
): StoryLedger {
  const ch1 = chapters[0];
  const anchors = ch1
    ? extractTitleLocationAndKeywords(ch1.title, ch1.outlineHook)
    : { primaryLocation: '', locations: [], keywords: [] };
  const worldRules = blueprint.worldRule
    .split(/[。；;\n]+/)
    .map((s) => stripBlueprintSpecLabels(s))
    .filter((s) => s.length >= 6)
    .slice(0, 5);
  const cleanGfItem = stripBlueprintSpecLabels(blueprint.goldenFinger).slice(0, 32);
  return {
    currentTimeLocation: anchors.primaryLocation || '第1章开局核心场景',
    protagonistState: `第1章切入：${blueprint.goldenThreeChapters[0]?.hook?.slice(0, 64) || blueprint.protagonistCard.slice(0, 64)}`,
    inventory: cleanGfItem ? [cleanGfItem] : [],
    worldRules,
    styleSample: blueprint.openingSample.trim().slice(0, 900),
    chapterEvents: [],
    updatedAt: now,
  };
}
