import { withShortNames } from '../fusion/legacyTitles';
import { normalizeFusionWeights } from '../../../shared/writingWeights';
import type {
  ChapterItem,
  LaunchFromBlueprintRequest,
  StoryLedger,
  WorkspaceState,
  WritingWeightConfig,
} from '../../../shared/types';
import type { StorageContext } from './types';
import { assetsFileName, normalizeProject } from './normalizers';
import { filePath, writeEnvelope, writeJsonAtomic } from './envelope';
import { SCHEMA_VERSION } from './types';
import {
  loadFusionHistory,
  loadOrSeedDeconstructedBooks,
  loadOrSeedProjectAssets,
  loadOrSeedProjectRegistry,
} from './loaders';
import { assembleWorkspaceState } from './workspace';
import { buildProjectFusionDna, deriveStylesFromBlueprint } from './blueprintDna';
import { buildLedgerFromBlueprint } from './blueprintLedger';
import { extractCharactersFromBlueprint } from './blueprintCast';
import { buildChaptersFromBlueprint, extractForeshadowsFromBlueprint } from './blueprintAssets';

export async function launchFromBlueprint(ctx: StorageContext, req: LaunchFromBlueprintRequest): Promise<WorkspaceState> {
  const history = await loadFusionHistory(ctx);
  const original =
    history.find((item) => item.id === req.blueprintId) ?? (req.blueprintId === 'latest' ? history[0] : undefined);
  if (!original) {
    throw new Error('未找到指定的融书蓝图，请先生成融书蓝图后再进入写作');
  }

  const blueprint = withShortNames(original);
  const now = new Date().toISOString();
  const targetChapterWords =
    typeof req.targetChapterWords === 'number' && Number.isFinite(req.targetChapterWords)
      ? Math.min(6000, Math.max(1000, Math.round(req.targetChapterWords)))
      : 4000;

  const bestRecommended =
    blueprint.recommendedTitles.find((t) => t.uniqueness?.status === 'unique') ??
    blueprint.recommendedTitles.find((t) => t.uniqueness?.status !== 'duplicate') ??
    blueprint.recommendedTitles[0];
  const rawTitle = (req.chosenTitle?.trim() || bestRecommended?.title || '《融书原创新作》').trim();
  const finalTitle = rawTitle.startsWith('《') ? rawTitle : `《${rawTitle}》`;

  const cleanSources = blueprint.sourceBookTitles
    .map((t) => t.replace(/^《|》$/g, '').trim())
    .filter((t) => t.length > 0);
  const subtitle =
    cleanSources.length > 0
      ? `融合《${cleanSources.slice(0, 3).join('》《')}》爆款结构 · 单章 ${targetChapterWords} 字连载工程`
      : `融书蓝图立项 · 单章 ${targetChapterWords} 字原创连载工程`;

  const dialogueNotes = blueprint.dialogueStyleGuide
    .slice(0, 3)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('；');
  const premiseParts = [
    blueprint.logline.trim(),
    blueprint.worldRule.trim() ? `【世界观底层规则】${blueprint.worldRule.trim()}` : '',
    dialogueNotes ? `【节奏与文风指南】${dialogueNotes}` : '',
  ].filter((part) => part.length > 0);
  const premise = premiseParts.join('\n\n');

  const styles = deriveStylesFromBlueprint(blueprint);
  const blueprintCharacters = extractCharactersFromBlueprint(blueprint);
  const blueprintForeshadows = extractForeshadowsFromBlueprint(blueprint);
  const blueprintChapters = buildChaptersFromBlueprint(blueprint, now);
  const blueprintLedger = buildLedgerFromBlueprint(blueprint, blueprintChapters, now);
  const allDeconstructed = await loadOrSeedDeconstructedBooks(ctx);
  const blueprintDna = buildProjectFusionDna(blueprint, allDeconstructed);
  // 继承蓝图开篇权重，并默认开启「按章自动演进」：前 15 章沿用融书设定，16 章起自动提世界观、收紧外挂防后期崩盘
  const inheritedWeights = normalizeFusionWeights(blueprint.weightsApplied);
  const blueprintWritingWeights: WritingWeightConfig | undefined = inheritedWeights
    ? { mode: 'auto-stage', weights: inheritedWeights }
    : undefined;
  const linkedSourceIds =
    blueprint.sourceBookIds && blueprint.sourceBookIds.length > 0
      ? [...blueprint.sourceBookIds]
      : blueprintDna.sourceBookIds
        ? [...blueprintDna.sourceBookIds]
        : undefined;

  const registry = await loadOrSeedProjectRegistry(ctx);

  if (req.mode === 'new-project') {
    const newProject = normalizeProject({
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: finalTitle,
      subtitle,
      premise,
      goldenFinger: blueprint.goldenFinger.trim(),
      styles,
      targetPlatform: 'fanqie',
      // U1：样稿只作文风参考（fusionDna.styleSample），不再作为正文
      draftText: '',
      sourceBlueprintId: blueprint.id,
      ...(linkedSourceIds && linkedSourceIds.length > 0 ? { sourceBookIds: linkedSourceIds } : {}),
      fusionDna: blueprintDna,
      ...(blueprintWritingWeights ? { writingWeights: blueprintWritingWeights } : {}),
      targetChapterWords,
      updatedAt: now,
    });

    const nextProjects = [newProject, ...registry.projects];
    await Promise.all([
      writeEnvelope(ctx, 'project.json', newProject),
      writeEnvelope(ctx, 'projects.json', {
        activeProjectId: newProject.id,
        projects: nextProjects,
      }),
      writeEnvelope(ctx, 
        assetsFileName(newProject.id),
        {
          chapters: blueprintChapters,
          characters: blueprintCharacters,
          foreshadows: blueprintForeshadows,
          storyLedger: blueprintLedger,
          dramaEpisodes: [],
        },
        true,
      ),
    ]);
    return assembleWorkspaceState(ctx);
  }

  // mode === 'apply-current'
  const current =
    registry.projects.find((p) => p.id === registry.activeProjectId) ?? registry.projects[0];
  const existingAssets = await loadOrSeedProjectAssets(ctx, current);
  const mergeMode = req.chapterMergeMode ?? 'replace';
  if (mergeMode === 'replace') {
    // A3：覆盖前把旧资产落成备份，格式与 project-assets 相同，复制回原文件名即可恢复
    await writeJsonAtomic(
      filePath(ctx, `${assetsFileName(current.id)}.bak.${now.replace(/[:.]/g, '-')}.json`),
      { schemaVersion: SCHEMA_VERSION, updatedAt: now, data: existingAssets },
    );
  }

  let mergedChapters: ChapterItem[];
  if (mergeMode === 'append') {
    const existingTitles = new Set(existingAssets.chapters.map((c) => c.title.trim()));
    const additions = blueprintChapters.map((c, idx) => {
      const nextNo = existingAssets.chapters.length + idx + 1;
      const baseTitle = c.title.trim();
      const finalChTitle = existingTitles.has(baseTitle)
        ? `${baseTitle}（新篇）`
        : baseTitle;
      existingTitles.add(finalChTitle);
      return {
        ...c,
        chapterNo: nextNo,
        title: finalChTitle,
      };
    });
    mergedChapters = [...existingAssets.chapters, ...additions];
  } else {
    mergedChapters = blueprintChapters;
  }

  const existingCharNames = new Set(existingAssets.characters.map((c) => c.name.trim()));
  const mergedCharacters =
    mergeMode === 'replace'
      ? blueprintCharacters
      : [
          ...existingAssets.characters,
          ...blueprintCharacters.filter((c) => !existingCharNames.has(c.name.trim())),
        ];

  const existingFsTitles = new Set(existingAssets.foreshadows.map((f) => f.title.trim()));
  const mergedForeshadows =
    mergeMode === 'replace'
      ? blueprintForeshadows
      : [
          ...existingAssets.foreshadows,
          ...blueprintForeshadows.filter((f) => !existingFsTitles.has(f.title.trim())),
        ];

  const mergedLedger: StoryLedger =
    mergeMode === 'replace'
      ? blueprintLedger
      : {
          ...existingAssets.storyLedger,
          inventory: Array.from(
            new Set([...existingAssets.storyLedger.inventory, ...blueprintLedger.inventory]),
          ).slice(0, 12),
          worldRules: Array.from(
            new Set([...existingAssets.storyLedger.worldRules, ...blueprintLedger.worldRules]),
          ).slice(0, 10),
          updatedAt: now,
        };

  const updatedProject = normalizeProject({
    ...current,
    title: finalTitle,
    subtitle,
    // A9：append 保留当前书的前提与样稿，只追加章节
    premise: mergeMode === 'append' ? current.premise : premise,
    goldenFinger:
      mergeMode === 'replace'
        ? blueprint.goldenFinger.trim()
        : blueprint.goldenFinger.trim() || current.goldenFinger,
    styles,
    draftText: mergeMode === 'append' ? current.draftText : '',
    sourceBlueprintId: blueprint.id,
    // 无新来源时清空，避免残留旧的 sourceBookIds（A9）
    sourceBookIds: linkedSourceIds,
    fusionDna: blueprintDna,
    writingWeights: mergeMode === 'append' ? current.writingWeights : blueprintWritingWeights,
    targetChapterWords,
    updatedAt: now,
  });

  const updatedProjects = registry.projects.map((p) =>
    p.id === updatedProject.id ? updatedProject : p,
  );

  await Promise.all([
    writeEnvelope(ctx, 'project.json', updatedProject),
    writeEnvelope(ctx, 'projects.json', {
      activeProjectId: updatedProject.id,
      projects: updatedProjects,
    }),
    writeEnvelope(ctx, 
      assetsFileName(updatedProject.id),
      {
        chapters: mergedChapters,
        characters: mergedCharacters,
        foreshadows: mergedForeshadows,
        storyLedger: mergedLedger,
        dramaEpisodes: mergeMode === 'replace' ? [] : (existingAssets.dramaEpisodes ?? []),
      },
      true,
    ),
  ]);
  return assembleWorkspaceState(ctx);
}
