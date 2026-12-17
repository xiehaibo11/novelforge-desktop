import { useEffect, useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { FusionBlueprint } from '@shared/types';

export interface BlueprintChapterFilterState {
  readonly bpChapterVolume: string;
  readonly setBpChapterVolume: Dispatch<SetStateAction<string>>;
  readonly bpChapterQuery: string;
  readonly setBpChapterQuery: Dispatch<SetStateAction<string>>;
  readonly bpChapterPage: number;
  readonly setBpChapterPage: Dispatch<SetStateAction<number>>;
  readonly blueprintVolumes: string[];
  readonly filteredBlueprintChapters: FusionBlueprint['goldenThreeChapters'];
  readonly BP_CHAPTERS_PER_PAGE: number;
  readonly totalBpChapterPages: number;
  readonly safeBpChapterPage: number;
  readonly pagedBlueprintChapters: FusionBlueprint['goldenThreeChapters'];
}

export function useBlueprintChapterFilter({
  activeBlueprint,
}: {
  readonly activeBlueprint: FusionBlueprint | null;
}): BlueprintChapterFilterState {
  const [bpChapterVolume, setBpChapterVolume] = useState<string>('ALL');
  const [bpChapterQuery, setBpChapterQuery] = useState<string>('');
  const [bpChapterPage, setBpChapterPage] = useState<number>(1);

  useEffect(() => {
    setBpChapterVolume('ALL');
    setBpChapterQuery('');
    setBpChapterPage(1);
  }, [activeBlueprint?.id]);

  const blueprintVolumes = useMemo(() => {
    if (!activeBlueprint) return [] as string[];
    return Array.from(
      new Set(
        activeBlueprint.goldenThreeChapters
          .map((ch) => ch.volumeName?.trim() ?? '')
          .filter((v) => v.length > 0),
      ),
    );
  }, [activeBlueprint]);

  const filteredBlueprintChapters = useMemo(() => {
    if (!activeBlueprint) return [];
    const q = bpChapterQuery.trim().toLowerCase();
    return activeBlueprint.goldenThreeChapters.filter((ch) => {
      if (bpChapterVolume !== 'ALL' && (ch.volumeName?.trim() ?? '') !== bpChapterVolume) {
        return false;
      }
      if (!q) return true;
      const hay = `第${ch.chapterNo}章 ${ch.title} ${ch.volumeName ?? ''} ${ch.hook} ${ch.conflict} ${ch.payoff}`.toLowerCase();
      return hay.includes(q);
    });
  }, [activeBlueprint, bpChapterQuery, bpChapterVolume]);

  const BP_CHAPTERS_PER_PAGE = 20;
  const totalBpChapterPages = Math.max(
    1,
    Math.ceil(filteredBlueprintChapters.length / BP_CHAPTERS_PER_PAGE),
  );
  const safeBpChapterPage = Math.min(bpChapterPage, totalBpChapterPages);
  const pagedBlueprintChapters = useMemo(() => {
    const start = (safeBpChapterPage - 1) * BP_CHAPTERS_PER_PAGE;
    return filteredBlueprintChapters.slice(start, start + BP_CHAPTERS_PER_PAGE);
  }, [filteredBlueprintChapters, safeBpChapterPage]);

  return {
    bpChapterVolume, setBpChapterVolume, bpChapterQuery, setBpChapterQuery, bpChapterPage, setBpChapterPage,
    blueprintVolumes, filteredBlueprintChapters, BP_CHAPTERS_PER_PAGE, totalBpChapterPages, safeBpChapterPage,
    pagedBlueprintChapters,
  };
}
