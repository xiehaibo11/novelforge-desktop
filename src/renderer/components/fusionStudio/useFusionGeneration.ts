import { useRef, useState } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { FusionBlueprint, NovelProject, TitleUniquenessReport } from '@shared/types';
import type { BlueprintSubTab } from './constants';
import type { FusionConfigState } from './useFusionConfig';
import type { FusionSelectionState } from './useFusionSelection';

export interface FusionGenerationState {
  readonly generating: boolean;
  readonly fusionError: string | null;
  readonly setFusionError: Dispatch<SetStateAction<string | null>>;
  readonly handleGenerateFusion: () => Promise<void>;
  readonly blueprintCardRef: RefObject<HTMLDivElement | null>;
}

interface UseFusionGenerationParams {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
  readonly isMountedRef: RefObject<boolean>;
  readonly onBlueprintGenerated: (blueprint: FusionBlueprint) => void;
  readonly config: FusionConfigState;
  readonly selection: FusionSelectionState;
  readonly autoCheckedBpIdsRef: RefObject<Set<string>>;
  readonly setTitleReports: Dispatch<SetStateAction<Record<string, TitleUniquenessReport>>>;
  readonly setActiveBlueprintId: Dispatch<SetStateAction<string | null>>;
  readonly setSubTab: Dispatch<SetStateAction<BlueprintSubTab>>;
}

export function useFusionGeneration({
  api,
  project,
  onNotify,
  isMountedRef,
  onBlueprintGenerated,
  config,
  selection,
  autoCheckedBpIdsRef,
  setTitleReports,
  setActiveBlueprintId,
  setSubTab,
}: UseFusionGenerationParams): FusionGenerationState {
  const { weights, useLlm, genreFocus, chapterCount, fullBookReference, sourceDrivenOnly, fusionStyles } = config;
  const { selectedIds, refBookChapterCount, resolvedReferenceBook, elementMapping } = selection;
  const blueprintCardRef = useRef<HTMLDivElement | null>(null);
  const [generating, setGenerating] = useState<boolean>(false);
  const [fusionError, setFusionError] = useState<string | null>(null);

  async function handleGenerateFusion(): Promise<void> {
    if (selectedIds.length === 0) {
      onNotify('请先在左侧拆书资产库中勾选至少 1 本参考作品', 'error');
      return;
    }

    setGenerating(true);
    setFusionError(null);
    try {
      const effectiveChapterCount = fullBookReference
        ? refBookChapterCount > 0
          ? Math.min(2000, Math.max(3, refBookChapterCount))
          : Math.max(30, chapterCount)
        : Math.min(2000, Math.max(3, chapterCount));
      const res = await api.generateFusion({
        sourceIds: selectedIds,
        projectTitle: sourceDrivenOnly ? '' : project.title,
        premise: sourceDrivenOnly ? '' : project.premise,
        styles: fusionStyles,
        weights,
        useLlm,
        genreFocus,
        chapterCount: effectiveChapterCount,
        fullBookReference,
        ...(resolvedReferenceBook ? { referenceBookId: resolvedReferenceBook.id } : {}),
        elementMapping,
        sourceDrivenOnly,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        const nextReports: Record<string, TitleUniquenessReport> = {};
        for (const idea of res.data.recommendedTitles) {
          if (idea.uniqueness) {
            nextReports[idea.title.trim()] = idea.uniqueness;
          }
        }
        setTitleReports((prev) => ({ ...prev, ...nextReports }));
        autoCheckedBpIdsRef.current.add(res.data.id);
        onBlueprintGenerated(res.data);
        setActiveBlueprintId(res.data.id);
        setSubTab('overview');
        const uniqueCount = res.data.recommendedTitles.filter(
          (t) => t.uniqueness?.status === 'unique',
        ).length;
        const chTotal = res.data.goldenThreeChapters.length;
        const titleStatus = res.data.recommendedTitles.length
          ? `${uniqueCount}/${res.data.recommendedTitles.length} 个书名未见重名`
          : '暂无合适短名，可自行拟名';
        onNotify(
          res.data.fullBookReference
            ? `整书全章创作蓝图已生成（共 ${chTotal} 章分卷细纲 · ${titleStatus}），可一键立项进入写作工坊！`
            : `融书蓝图已生成（${chTotal} 章细纲 · ${titleStatus}），点击下方「一键立项」即可直接进入 4000 字/章写作！`,
          'success',
        );
        window.setTimeout(() => {
          blueprintCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      } else {
        setFusionError(res.error.message);
        onNotify(`融书失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '生成融书蓝图时发生异常';
      setFusionError(message);
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setGenerating(false);
      }
    }
  }

  return { generating, fusionError, setFusionError, handleGenerateFusion, blueprintCardRef };
}
