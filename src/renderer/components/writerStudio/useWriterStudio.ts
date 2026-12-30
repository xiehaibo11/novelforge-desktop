// 写作工坊顶层状态与领域动作聚合 Hook（将 10 个子 Hook 收拢为 WriterStudioAll，使视图入口精简清晰）。
import { useChapterGenerateActions } from './useChapterGenerateActions';
import { useChapterListActions } from './useChapterListActions';
import { useChapterQualityActions } from './useChapterQualityActions';
import { useContinuousWriting } from './useContinuousWriting';
import { useLedgerActions } from './useLedgerActions';
import { useStoryBibleActions } from './useStoryBibleActions';
import { useWriterFusionContext } from './useWriterFusionContext';
import { useWriterProjectActions } from './useWriterProjectActions';
import { useWriterStudioDerived } from './useWriterStudioDerived';
import { useWriterStudioState } from './useWriterStudioState';
import { useWriterSyncEffects } from './useWriterSyncEffects';
import type { WriterStudioAll, WriterStudioShared, WriterStudioViewProps } from './writerStudioTypes';

export function useWriterStudio(props: WriterStudioViewProps): WriterStudioAll {
  const resetVersion = props.resetVersion ?? 0;
  const deconstructedBooks = props.deconstructedBooks ?? [];
  const base = useWriterStudioState(props);
  const fusion = useWriterFusionContext({ ...props, deconstructedBooks });
  const derived = useWriterStudioDerived({ ...props, ...base });
  const shared: WriterStudioShared = {
    ...props,
    resetVersion,
    deconstructedBooks,
    ...base,
    ...fusion,
    ...derived,
  };
  useWriterSyncEffects(shared);
  const listActions = useChapterListActions(shared);
  const ledgerActions = useLedgerActions({ ...shared, ...listActions });
  const qualityActions = useChapterQualityActions({ ...shared, ...listActions });
  const writing = { ...shared, ...listActions, ...ledgerActions };
  const generateActions = useContinuousWriting({ ...writing, ...useChapterGenerateActions(writing) });
  const projectActions = useWriterProjectActions({ ...shared, ...listActions });
  const bibleActions = useStoryBibleActions(shared);

  return {
    ...shared,
    ...listActions,
    ...ledgerActions,
    ...qualityActions,
    ...generateActions,
    ...projectActions,
    ...bibleActions,
  };
}
