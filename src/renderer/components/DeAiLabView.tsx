import type { ReactElement } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { ChapterItem, NovelProject } from '@shared/types';
import { DeAiActionBar } from './deAiLab/DeAiActionBar';
import { DeAiBookScanPanel } from './deAiLab/DeAiBookScanPanel';
import { DeAiEditorPane } from './deAiLab/DeAiEditorPane';
import { DeAiLabHeader } from './deAiLab/DeAiLabHeader';
import { DeAiResultPane } from './deAiLab/DeAiResultPane';
import { buildMetricCards, getRiskMeta } from './deAiLab/deAiLabFormat';
import { useDeAiAnalysisActions } from './deAiLab/useDeAiAnalysisActions';
import { useDeAiDraftActions } from './deAiLab/useDeAiDraftActions';
import { useDeAiLabState } from './deAiLab/useDeAiLabState';

export interface DeAiLabViewProps {
  api: DesktopApi;
  project: NovelProject;
  chapters: ChapterItem[];
  linkedChapterId: string | null;
  hasLlmConfigured: boolean;
  resetVersion?: number;
  editorText: string;
  onEditorTextChange: (text: string) => void;
  onSelectLinkedChapter: (chapterId: string | null) => void;
  onWriteBackToChapter: (chapterId: string, content: string, aiScore?: number) => Promise<void>;
  onProjectDraftSynced: (project: NovelProject) => void;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export function DeAiLabView({
  api,
  project,
  chapters,
  linkedChapterId,
  hasLlmConfigured,
  resetVersion = 0,
  editorText,
  onEditorTextChange,
  onSelectLinkedChapter,
  onWriteBackToChapter,
  onProjectDraftSynced,
  onNotify,
}: DeAiLabViewProps): ReactElement {
  const state = useDeAiLabState(chapters, linkedChapterId, editorText, project.id, resetVersion, project.styles);
  const analysisActions = useDeAiAnalysisActions({ api, project, editorText, onNotify, state });
  const draftActions = useDeAiDraftActions({
    api,
    project,
    chapters,
    editorText,
    onNotify,
    onSelectLinkedChapter,
    onEditorTextChange,
    onWriteBackToChapter,
    onProjectDraftSynced,
    state,
  });
  const { activeReport, rewriteResult, detecting, rewriting, bookScanList } = state;
  const adoptBusy = state.writingBack || state.syncingDraft;
  const adoptLabel = state.linkedChapter
    ? `采用并写回第 ${state.linkedChapter.chapterNo} 章`
    : '采用并存入项目草稿';

  const busy = detecting || rewriting;
  const metricCards = activeReport ? buildMetricCards(activeReport.metrics) : [];
  const riskMeta = activeReport ? getRiskMeta(activeReport.riskLevel) : null;
  const wordDeltaPct =
    rewriteResult === null
      ? null
      : typeof rewriteResult.wordCountDeltaPct === 'number'
        ? rewriteResult.wordCountDeltaPct
        : rewriteResult.originalText.replace(/\s+/g, '').length > 0
          ? Math.round(
              ((rewriteResult.rewrittenText.replace(/\s+/g, '').length -
                rewriteResult.originalText.replace(/\s+/g, '').length) /
                rewriteResult.originalText.replace(/\s+/g, '').length) *
                100,
            )
          : 0;

  return (
    <div className="p-6 max-w-[1560px] mx-auto space-y-5">
      <DeAiLabHeader
        {...state}
        {...analysisActions}
        {...draftActions}
        chapters={chapters}
        linkedChapterId={linkedChapterId}
      />

      {/* Whole-Book Batch AI Health Scan Panel */}
      {bookScanList && bookScanList.length > 0 && (
        <DeAiBookScanPanel
          bookScanList={bookScanList}
          linkedChapterId={linkedChapterId}
          setBookScanList={state.setBookScanList}
          handleLoadChapter={draftActions.handleLoadChapter}
        />
      )}

      {/* Top Action & Strategy Bar */}
      <DeAiActionBar
        {...state}
        {...draftActions}
        {...analysisActions}
        hasLlmConfigured={hasLlmConfigured}
        busy={busy}
      />

      {/* Dual-Pane Workbench */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <DeAiEditorPane
          {...state}
          {...draftActions}
          editorText={editorText}
          onEditorTextChange={onEditorTextChange}
          hasLlmConfigured={hasLlmConfigured}
        />
        <DeAiResultPane
          {...state}
          {...draftActions}
          {...analysisActions}
          busy={busy}
          adoptBusy={adoptBusy}
          adoptLabel={adoptLabel}
          riskMeta={riskMeta}
          metricCards={metricCards}
          wordDeltaPct={wordDeltaPct}
        />
      </div>
    </div>
  );
}
