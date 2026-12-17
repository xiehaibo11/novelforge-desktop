import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type {
  DeconstructedBook,
  FusionBlueprint,
  NovelProject,
  TitleIdea,
  TitleUniquenessReport,
} from '@shared/types';
import { titleDeepVerdict } from '@shared/titleVerdict';
import type { FusionConfigState } from './useFusionConfig';
import type { FusionSelectionState } from './useFusionSelection';

export interface TitleReplacementState {
  readonly applyingTitleId: string | null;
  readonly replacingTitleId: string | null;
  readonly batchReplacing: boolean;
  readonly handleReplaceConflictingTitle: (idea: TitleIdea) => Promise<void>;
  readonly handleBatchReplaceConflicts: () => Promise<void>;
  readonly handleApplyRecommendedTitle: (id: string, title: string) => Promise<void>;
}

interface UseTitleReplacementParams {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
  readonly isMountedRef: { current: boolean };
  readonly onApplyTitle: (title: string) => Promise<void>;
  readonly onBlueprintUpdated: (blueprint: FusionBlueprint) => void;
  readonly activeBlueprint: FusionBlueprint | null;
  readonly deconstructedBooks: DeconstructedBook[];
  readonly config: FusionConfigState;
  readonly selection: FusionSelectionState;
  readonly getReportForIdea: (idea: TitleIdea) => TitleUniquenessReport | undefined;
  readonly setTitleReports: Dispatch<SetStateAction<Record<string, TitleUniquenessReport>>>;
}

export function useTitleReplacement({
  api,
  project,
  onNotify,
  isMountedRef,
  onApplyTitle,
  onBlueprintUpdated,
  activeBlueprint,
  deconstructedBooks,
  config,
  selection,
  getReportForIdea,
  setTitleReports,
}: UseTitleReplacementParams): TitleReplacementState {
  const { sourceDrivenOnly, fusionStyles } = config;
  const { selectedIds } = selection;
  const [applyingTitleId, setApplyingTitleId] = useState<string | null>(null);
  const [replacingTitleId, setReplacingTitleId] = useState<string | null>(null);
  const [batchReplacing, setBatchReplacing] = useState<boolean>(false);
  const projectIdRef = useRef(project.id);
  useEffect(() => {
    projectIdRef.current = project.id;
  }, [project.id]);

  async function handleReplaceConflictingTitle(idea: TitleIdea): Promise<void> {
    if (!activeBlueprint) {
      return;
    }
    setReplacingTitleId(idea.id);
    try {
      const bpSourceIds =
        activeBlueprint.sourceBookIds && activeBlueprint.sourceBookIds.length > 0
          ? activeBlueprint.sourceBookIds
          : selectedIds;
      const bpStyles = activeBlueprint.stylesApplied ?? fusionStyles;
      const bpSourceDriven = activeBlueprint.sourceDrivenOnly ?? sourceDrivenOnly;
      const res = await api.replaceDuplicateTitle({
        conflictTitle: idea.title,
        sourceIds: bpSourceIds,
        premise: bpSourceDriven ? activeBlueprint.logline : project.premise,
        styles: bpStyles,
        avoidTitles: [
          ...deconstructedBooks.map((b) => b.title),
          ...activeBlueprint.recommendedTitles.map((t) => t.title),
        ],
        blueprintId: activeBlueprint.id,
        titleIdeaId: idea.id,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        const nextIdea: TitleIdea = {
          ...res.data.idea,
          id: idea.id,
          uniqueness: res.data.report,
        };
        setTitleReports((prev) => ({
          ...prev,
          [nextIdea.title.trim()]: res.data.report,
        }));
        onBlueprintUpdated({
          ...activeBlueprint,
          recommendedTitles: activeBlueprint.recommendedTitles.map((t) =>
            t.id === idea.id ? nextIdea : t,
          ),
        });
        onNotify(
          `已替换为全网查重通过的新书名：${nextIdea.title}`,
          res.data.report.status === 'unique' ? 'success' : 'info',
        );
      } else {
        onNotify(`自动换名失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      onNotify(err instanceof Error ? err.message : '替换书名异常', 'error');
    } finally {
      if (isMountedRef.current) {
        setReplacingTitleId(null);
      }
    }
  }

  async function handleBatchReplaceConflicts(): Promise<void> {
    if (!activeBlueprint) {
      return;
    }
    const conflicts = activeBlueprint.recommendedTitles.filter((idea) => {
      const rep = getReportForIdea(idea);
      return rep && (rep.status === 'duplicate' || rep.status === 'similar');
    });
    if (conflicts.length === 0) {
      onNotify('当前所有推荐书名均无重名或高危撞名', 'info');
      return;
    }
    setBatchReplacing(true);
    try {
      let currentTitles = [...activeBlueprint.recommendedTitles];
      let replacedCount = 0;
      const avoidPool = new Set<string>([
        ...deconstructedBooks.map((b) => b.title),
        ...currentTitles.map((t) => t.title),
      ]);

      const bpSourceIds =
        activeBlueprint.sourceBookIds && activeBlueprint.sourceBookIds.length > 0
          ? activeBlueprint.sourceBookIds
          : selectedIds;
      const bpStyles = activeBlueprint.stylesApplied ?? fusionStyles;
      const bpSourceDriven = activeBlueprint.sourceDrivenOnly ?? sourceDrivenOnly;

      for (const target of conflicts) {
        const res = await api.replaceDuplicateTitle({
          conflictTitle: target.title,
          sourceIds: bpSourceIds,
          premise: bpSourceDriven ? activeBlueprint.logline : project.premise,
          styles: bpStyles,
          avoidTitles: Array.from(avoidPool),
          blueprintId: activeBlueprint.id,
          titleIdeaId: target.id,
        });
        if (!isMountedRef.current) {
          return;
        }
        if (res.ok) {
          const nextIdea: TitleIdea = {
            ...res.data.idea,
            id: target.id,
            uniqueness: res.data.report,
          };
          avoidPool.add(nextIdea.title);
          replacedCount += 1;
          currentTitles = currentTitles.map((t) => (t.id === target.id ? nextIdea : t));
          setTitleReports((prev) => ({
            ...prev,
            [nextIdea.title.trim()]: res.data.report,
          }));
        }
      }

      if (replacedCount > 0) {
        onBlueprintUpdated({
          ...activeBlueprint,
          recommendedTitles: currentTitles,
        });
        onNotify(`已自动替换 ${replacedCount} 个冲突书名并通过全网复检`, 'success');
      }
    } finally {
      if (isMountedRef.current) {
        setBatchReplacing(false);
      }
    }
  }

  async function handleApplyRecommendedTitle(id: string, title: string): Promise<void> {
    const originId = project.id;
    setApplyingTitleId(id);
    try {
      // 书名不能与全网重复：应用前强制刷新深度查重，不用缓存结论
      const res = await api.checkTitlesUniqueness([title], true);
      if (!isMountedRef.current) return;
      if (!res.ok) {
        onNotify(`深度查重失败：${res.error.message}，暂不能设为书名`, 'error');
        return;
      }
      const report = res.data[0];
      if (report) {
        setTitleReports((prev) => ({ ...prev, [title.trim()]: report }));
      }
      const verdict = report ? titleDeepVerdict(report) : null;
      const blocked = verdict ? verdict.blocked : '深度查重没有返回结果';
      if (blocked) {
        onNotify(`《${title.replace(/^《|》$/g, '')}》未通过全网深度查重：${blocked}`, 'error');
        return;
      }
      if (projectIdRef.current !== originId) {
        onNotify('查重期间已切换作品，书名没有应用', 'info');
        return;
      }
      await onApplyTitle(title);
      if (verdict?.note) {
        onNotify(`${verdict.note}，已按番茄查重结果设为书名`, 'info');
      }
    } finally {
      if (isMountedRef.current) {
        setApplyingTitleId(null);
      }
    }
  }

  return {
    applyingTitleId, replacingTitleId, batchReplacing,
    handleReplaceConflictingTitle, handleBatchReplaceConflicts, handleApplyRecommendedTitle,
  };
}
