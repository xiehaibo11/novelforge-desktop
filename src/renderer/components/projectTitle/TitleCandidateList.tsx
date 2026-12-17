import type { ReactElement } from 'react';
import { Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import type { NovelProject, TitleIdea } from '@shared/types';
import { TitleIdeaCard } from './TitleIdeaCard';
import type { TitleChecks } from './useTitleChecks';
import type { TitleGeneration } from './useTitleGeneration';

export interface TitleCandidateListProps {
  readonly project: NovelProject;
  readonly titleIdeas: TitleIdea[];
  readonly hasGeneratedTitles: boolean;
  readonly checks: TitleChecks;
  readonly generation: TitleGeneration;
}

export function TitleCandidateList({
  project,
  titleIdeas,
  hasGeneratedTitles,
  checks,
  generation,
}: TitleCandidateListProps): ReactElement {
  const {
    checkingBatch,
    runBatchCheckOnIdeas,
    titleReports,
    replacingId,
    handleReplaceTitleIdea,
  } = checks;
  const {
    generating,
    handleGenerateTitles,
    copiedId,
    applyingTitleId,
    handleCopyTitle,
    handleSelectTitle,
  } = generation;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-400">
          {hasGeneratedTitles ? '最新生成的爆款候选书名' : '候选参考书名（支持一键批量全网查重）'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void runBatchCheckOnIdeas(titleIdeas, true)}
            disabled={checkingBatch || titleIdeas.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-cyber border border-cyber/35 transition-colors disabled:opacity-45"
          >
            {checkingBatch ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <ShieldCheck className="w-3 h-3" />
            )}
            {checkingBatch ? '全网查重中…' : '批量全网查重'}
          </button>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            共 {titleIdeas.length} 个候选
          </span>
        </div>
      </div>

      {generating ? (
        <div className="space-y-3">
          {[1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="p-4 rounded-xl bg-panel/70 border border-border animate-pulse space-y-2.5"
            >
              <div className="h-4 w-3/4 rounded bg-border/80" />
              <div className="h-2 w-1/3 rounded bg-border/60" />
              <div className="h-3 w-full rounded bg-border/50" />
            </div>
          ))}
        </div>
      ) : titleIdeas.length === 0 ? (
        <div className="py-10 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-3">
          <p className="text-sm text-slate-400">暂无候选标题，点击下方一键孵化高吸睛书名</p>
          <button
            type="button"
            onClick={() => void handleGenerateTitles()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-accent text-white hover:bg-orange-500"
          >
            <Sparkles className="w-3.5 h-3.5" />
            立即生成标题
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {titleIdeas.map((idea) => (
            <TitleIdeaCard
              key={idea.id}
              idea={idea}
              project={project}
              titleReports={titleReports}
              checkingBatch={checkingBatch}
              copiedId={copiedId}
              replacingId={replacingId}
              applyingTitleId={applyingTitleId}
              handleCopyTitle={handleCopyTitle}
              handleReplaceTitleIdea={handleReplaceTitleIdea}
              handleSelectTitle={handleSelectTitle}
            />
          ))}
        </div>
      )}
    </div>
  );
}
