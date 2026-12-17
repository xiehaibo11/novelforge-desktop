import type { ReactElement } from 'react';
import { Check, Copy, Loader2, RefreshCw } from 'lucide-react';
import type { NovelProject, TitleIdea, TitleUniquenessReport } from '@shared/types';
import { TitleUniquenessBadge } from '../TitleUniquenessBadge';

export interface TitleIdeaCardProps {
  readonly idea: TitleIdea;
  readonly project: NovelProject;
  readonly titleReports: Record<string, TitleUniquenessReport>;
  readonly checkingBatch: boolean;
  readonly copiedId: string | null;
  readonly replacingId: string | null;
  readonly applyingTitleId: string | null;
  readonly handleCopyTitle: (idea: TitleIdea) => Promise<void>;
  readonly handleReplaceTitleIdea: (idea: TitleIdea) => Promise<void>;
  readonly handleSelectTitle: (idea: TitleIdea) => Promise<void>;
}

export function TitleIdeaCard({
  idea,
  project,
  titleReports,
  checkingBatch,
  copiedId,
  replacingId,
  applyingTitleId,
  handleCopyTitle,
  handleReplaceTitleIdea,
  handleSelectTitle,
}: TitleIdeaCardProps): ReactElement {
  const stripQuotes = (s: string): string => s.replace(/^《|》$/g, '').trim();
  const isCurrent = stripQuotes(idea.title) === stripQuotes(project.title);
  const scoreClamped = Math.max(0, Math.min(100, Math.round(idea.hookScore)));
  const report = titleReports[idea.title.trim()] ?? idea.uniqueness;
  const isDuplicate = report?.status === 'duplicate';
  const isSimilar = report?.status === 'similar';
  return (
    <div
      key={idea.id}
      className={`p-4 rounded-xl border transition-all ${
        isDuplicate
          ? 'bg-rose-500/5 border-rose-500/40'
          : isCurrent
            ? 'bg-accent/10 border-accent/50'
            : 'bg-panel/80 border-border hover:border-slate-600'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5 flex-1 min-w-[220px]">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-100 leading-snug">
              {idea.title}
            </h3>
            {isCurrent && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-accent/20 text-orange-200 border border-accent/40">
                当前项目标题
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-cyber/15 text-cyber border border-cyber/30">
              {idea.angle}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400">吸睛指数</span>
              <div className="w-24 h-1.5 rounded-full bg-canvas overflow-hidden border border-border/60">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent to-amber-400"
                  style={{ width: `${scoreClamped}%` }}
                />
              </div>
              <span className="text-xs font-mono tabular-nums font-semibold text-accent">
                {scoreClamped}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyTitle(idea)}
            title="复制书名"
            className="p-2 rounded-lg bg-surface hover:bg-canvas text-slate-400 hover:text-slate-100 border border-border transition-colors"
          >
            {copiedId === idea.id ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
          {(isDuplicate || isSimilar) && (
            <button
              type="button"
              onClick={() => void handleReplaceTitleIdea(idea)}
              disabled={replacingId === idea.id}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${
                isDuplicate
                  ? 'bg-rose-500 hover:bg-rose-600 text-white'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40'
              }`}
            >
              {replacingId === idea.id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              换唯一新名
            </button>
          )}
          {!isDuplicate && (
            <button
              type="button"
              onClick={() => void handleSelectTitle(idea)}
              disabled={isCurrent || applyingTitleId === idea.id}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                isCurrent
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 cursor-default'
                  : 'bg-accent/90 hover:bg-accent text-white disabled:opacity-50'
              }`}
            >
              {applyingTitleId === idea.id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isCurrent ? (
                <Check className="w-3.5 h-3.5" />
              ) : null}
              {isCurrent ? '已设为标题' : '设为项目标题'}
            </button>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-400 mt-2.5 leading-relaxed">{idea.reason}</p>
      <div className="mt-2">
        <TitleUniquenessBadge
          report={report}
          checking={checkingBatch && !report}
        />
      </div>
    </div>
  );
}
