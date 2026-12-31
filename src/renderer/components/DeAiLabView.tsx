import { useMemo } from 'react';
import type { ReactElement } from 'react';
import { findOverusedPhrases, type OverusedPhrase } from '@shared/bookRepetition';
import type { DesktopApi } from '@shared/ipc';
import type { ChapterItem, CharacterCard, NovelProject, StoryLedger } from '@shared/types';
import { DeAiActionBar } from './deAiLab/DeAiActionBar';
import { DeAiBookScanPanel } from './deAiLab/DeAiBookScanPanel';
import { DeAiEditorPane } from './deAiLab/DeAiEditorPane';
import { DeAiLabHeader } from './deAiLab/DeAiLabHeader';
import { DeAiOverusedStrip } from './deAiLab/DeAiOverusedStrip';
import { DeAiResultPane } from './deAiLab/DeAiResultPane';
import { buildMetricCards, getRiskMeta } from './deAiLab/deAiLabFormat';
import { useDeAiAnalysisActions } from './deAiLab/useDeAiAnalysisActions';
import { useDeAiDraftActions } from './deAiLab/useDeAiDraftActions';
import { useDeAiLabState } from './deAiLab/useDeAiLabState';

export interface DeAiLabViewProps {
  api: DesktopApi;
  project: NovelProject;
  chapters: ChapterItem[];
  characters: CharacterCard[];
  storyLedger: StoryLedger;
  linkedChapterId: string | null;
  hasLlmConfigured: boolean;
  isActive?: boolean;
  resetVersion?: number;
  editorText: string;
  onEditorTextChange: (text: string) => void;
  onSelectLinkedChapter: (chapterId: string | null) => void;
  onWriteBackToChapter: (chapterId: string, content: string, aiScore?: number) => Promise<void>;
  onProjectDraftSynced: (project: NovelProject) => void;
  /** AI 给这一章打了分（正文没变时已存盘），同步到界面 */
  onChapterScored: (chapterId: string, content: string, aiScore: number) => void;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

const EMPTY_OVERUSED: OverusedPhrase[] = [];

export function DeAiLabView({
  api,
  project,
  chapters,
  characters,
  storyLedger,
  linkedChapterId,
  hasLlmConfigured,
  isActive = true,
  resetVersion = 0,
  editorText,
  onEditorTextChange,
  onSelectLinkedChapter,
  onWriteBackToChapter,
  onProjectDraftSynced,
  onChapterScored,
  onNotify,
}: DeAiLabViewProps): ReactElement {
  const state = useDeAiLabState(chapters, linkedChapterId, editorText, project.id, resetVersion, project.styles);
  // 页签藏在后台时不跟着每次存章重算全书高频词；切回本页时再按最新章节计算
  const overusedPhrases = useMemo(
    () => (isActive ? findOverusedPhrases(chapters, { project, characters, storyLedger }) : EMPTY_OVERUSED),
    [isActive, chapters, project, characters, storyLedger],
  );
  const analysisActions = useDeAiAnalysisActions({ api, project, chapters, editorText, overusedPhrases, onChapterScored, onNotify, state });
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
      {bookScanList && (bookScanList.length > 0 || state.scanningBook) && (
        <DeAiBookScanPanel
          bookScanList={bookScanList}
          scanningBook={state.scanningBook}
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
        busy={busy}
      />

      {overusedPhrases.length > 0 && (
        <DeAiOverusedStrip phrases={overusedPhrases} editorText={editorText} />
      )}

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
          wordDeltaPct={rewriteResult?.wordCountDeltaPct ?? null}
        />
      </div>
    </div>
  );
}
