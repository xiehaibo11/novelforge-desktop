import type { ReactElement } from 'react';
import { AlertTriangle } from 'lucide-react';
import { openFactDoubts } from '@shared/factDoubts';
import { Button } from '../ui/Button';
import { Progress } from '../ui/Progress';
import { Spinner } from '../ui/Spinner';
import { ChapterReviewPanel } from './ChapterReviewPanel';
import { FactDoubtsNote } from './FactDoubtsNote';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterGenerationStatusProps = Pick<WriterStudioAll, 'writerProgress' | 'chapters' | 'activeChapter' | 'handleSwitchChapter' | 'revisingChapter' | 'reviewReport' | 'setReviewReport' | 'generatingMode' | 'genElapsedSec' | 'genWarning' | 'handleReviseByReview' | 'handleDismissFactDoubts'>;

export function WriterGenerationStatus({ writerProgress, chapters, activeChapter, handleSwitchChapter, revisingChapter, reviewReport, setReviewReport, generatingMode, genElapsedSec, genWarning, handleReviseByReview, handleDismissFactDoubts }: WriterGenerationStatusProps): ReactElement {
  const writing = chapters.find((ch) => ch.id === writerProgress?.chapterId);
  const elsewhere = writing && writing.id !== activeChapter?.id ? writing : null;
  const doubts = activeChapter && writing?.id !== activeChapter.id ? openFactDoubts(activeChapter) : [];
  return (
    <>
      {writerProgress && generatingMode !== null && (
        <div className="p-2.5 rounded-xl bg-cyber/10 border border-cyber/35 space-y-1.5 text-xs shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-semibold text-cyber-ink">
              <Spinner />
              <span>
                {elsewhere && `正在写第 ${elsewhere.chapterNo} 章 `}
                [{writerProgress.stageIndex}/{writerProgress.totalStages}]{' '}
                {writerProgress.stageTitle}
              </span>
              {elsewhere && (
                <Button variant="link" onClick={() => void handleSwitchChapter(elsewhere.id)} className="text-cyber-ink font-semibold underline shrink-0 hover:text-slate-100">
                  去看这一章
                </Button>
              )}
            </span>
            <span className="font-mono tabular-nums text-slate-200 font-semibold flex items-center gap-2">
              <span className="text-[11px] text-cyber-ink">已耗时 {genElapsedSec}s</span>
              <span>
                {writerProgress.accumulatedChars.toLocaleString()} /{' '}
                {writerProgress.targetWords.toLocaleString()} 字
              </span>
            </span>
          </div>
          <Progress
            label="本章写作进度"
            // 流式出字后按实时字数平滑推进，尚无正文时按幕次给起步进度（最少 8%）
            value={Math.max(
              8,
              Math.min(
                99,
                writerProgress.accumulatedChars > 0 && writerProgress.targetWords > 0
                  ? Math.round((writerProgress.accumulatedChars / writerProgress.targetWords) * 100)
                  : Math.round((writerProgress.stageIndex / Math.max(1, writerProgress.totalStages)) * 100),
              ),
            )}
            className="[&>div]:bg-gradient-to-r [&>div]:from-accent [&>div]:to-cyber [&>div]:duration-300"
          />
        </div>
      )}

      {genWarning && (
        <div className="flex items-start gap-2 p-2.5 rounded-xl bg-warning/10 border border-warning/30 text-xs text-warning shrink-0">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{genWarning}</span>
        </div>
      )}

      {doubts.length > 0 && <FactDoubtsNote doubts={doubts} onDismiss={() => void handleDismissFactDoubts()} />}

      {reviewReport && (
        <div className="shrink-0">
          <ChapterReviewPanel
            report={reviewReport}
            revising={revisingChapter}
            onRevise={() => void handleReviseByReview()}
            onClose={() => setReviewReport(null)}
          />
        </div>
      )}
    </>
  );
}
