import type { ReactElement } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { ChapterReviewPanel } from './ChapterReviewPanel';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterGenerationStatusProps = Pick<WriterStudioAll, 'writerProgress' | 'revisingChapter' | 'reviewReport' | 'setReviewReport' | 'generatingMode' | 'genElapsedSec' | 'genWarning' | 'handleReviseByReview'>;

export function WriterGenerationStatus({ writerProgress, revisingChapter, reviewReport, setReviewReport, generatingMode, genElapsedSec, genWarning, handleReviseByReview }: WriterGenerationStatusProps): ReactElement {
  return (
    <>
      {writerProgress && generatingMode !== null && (
        <div className="p-2.5 rounded-xl bg-cyber/10 border border-cyber/35 space-y-1.5 text-xs shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-semibold text-cyber">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>
                [{writerProgress.stageIndex}/{writerProgress.totalStages}]{' '}
                {writerProgress.stageTitle}
              </span>
            </span>
            <span className="font-mono tabular-nums text-slate-200 font-semibold flex items-center gap-2">
              <span className="text-[11px] text-cyber/90">已耗时 {genElapsedSec}s</span>
              <span>
                {writerProgress.accumulatedChars.toLocaleString()} /{' '}
                {writerProgress.targetWords.toLocaleString()} 字
              </span>
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-canvas overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent to-cyber transition-all duration-500"
              style={{
                width: `${Math.min(
                  100,
                  Math.max(
                    8,
                    Math.round(
                      (writerProgress.stageIndex / Math.max(1, writerProgress.totalStages)) *
                        100,
                    ),
                  ),
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {genWarning && (
        <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 shrink-0">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{genWarning}</span>
        </div>
      )}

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
