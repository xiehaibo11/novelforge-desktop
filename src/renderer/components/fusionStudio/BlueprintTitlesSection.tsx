import type { ReactElement } from 'react';
import { isShortBookTitle, bookTitleBody, orderTitleIdeas } from '@shared/bookTitle';
import { TitleUniquenessBadge } from '../TitleUniquenessBadge';
import type { TitleReplacementState } from './useTitleReplacement';
import type { TitleUniquenessState } from './useTitleUniquenessChecks';
import type { FusionBlueprint, NovelProject, TitleUniquenessReport } from '@shared/types';
import { Check, Flame, Loader2, RefreshCw, Search, ShieldCheck } from 'lucide-react';

export interface BlueprintTitlesSectionProps {
  readonly project: NovelProject;
  readonly activeBlueprint: FusionBlueprint;
  readonly titleChecks: TitleUniquenessState;
  readonly replacement: TitleReplacementState;
}

export function BlueprintTitlesSection({
  project,
  activeBlueprint,
  titleChecks,
  replacement,
}: BlueprintTitlesSectionProps): ReactElement {
  const { checkingTitles, customCheckInput, setCustomCheckInput, customCheckLoading, customCheckReport, setCustomCheckReport, getReportForIdea, runBatchTitleCheck, handleCheckCustomTitle } = titleChecks;
  const { applyingTitleId, replacingTitleId, batchReplacing, handleReplaceConflictingTitle, handleBatchReplaceConflicts, handleApplyRecommendedTitle } = replacement;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-accent" />
            剧情短书名 · 优先 3–6 字
          </h3>
          {(() => {
            const reports = activeBlueprint.recommendedTitles
              .map((idea) => getReportForIdea(idea))
              .filter((r): r is TitleUniquenessReport => Boolean(r));
            if (reports.length === 0) return null;
            const uniq = reports.filter((r) => r.status === 'unique').length;
            const sim = reports.filter((r) => r.status === 'similar').length;
            const dup = reports.filter((r) => r.status === 'duplicate').length;
            return (
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                <span className="text-emerald-300 font-semibold">{uniq} 未见重名</span>
                {sim > 0 && (
                  <span className="text-amber-300 font-semibold ml-1.5">{sim} 相似</span>
                )}
                {dup > 0 && (
                  <span className="text-rose-300 font-semibold ml-1.5">{dup} 重名</span>
                )}
              </span>
            );
          })()}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {activeBlueprint.recommendedTitles.some((idea) => {
            const rep = getReportForIdea(idea);
            return !isShortBookTitle(idea.title) || rep?.status === 'duplicate' || rep?.status === 'similar';
          }) && (
            <button
              type="button"
              onClick={() => void handleBatchReplaceConflicts()}
              disabled={batchReplacing || checkingTitles || replacingTitleId !== null}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 transition-colors disabled:opacity-50"
            >
              {batchReplacing ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
              {batchReplacing ? '重拟并查重中…' : '重拟长名和冲突书名'}
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              void runBatchTitleCheck(
                activeBlueprint.recommendedTitles.map((t) => t.title),
                true,
              )
            }
            disabled={checkingTitles || batchReplacing || !activeBlueprint.recommendedTitles.length}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-cyber border border-cyber/35 transition-colors disabled:opacity-50"
          >
            {checkingTitles ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <ShieldCheck className="w-3 h-3" />
            )}
            {checkingTitles ? '全网查重中…' : '重新全网查重'}
          </button>
        </div>
      </div>

      {/* Quick Custom Book Title Full-Web Checker */}
      <div className="p-2.5 rounded-xl bg-panel/60 border border-border/80 space-y-2">
        <div className="flex gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={customCheckInput}
              onChange={(e) => {
                setCustomCheckInput(e.target.value);
                setCustomCheckReport(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleCheckCustomTitle();
                }
              }}
              placeholder="自定义书名全网查重（同时检测番茄 / 纵横 / 百度百科 / 全网热词 / 本地拆书库）…"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-surface border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleCheckCustomTitle()}
            disabled={customCheckLoading || !customCheckInput.trim()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-45 shrink-0"
          >
            {customCheckLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5" />
            )}
            全网查重
          </button>
        </div>

        {customCheckReport && (
          <div className="flex flex-wrap items-start justify-between gap-2 pt-1">
            <div className="flex-1 min-w-[200px]">
              <TitleUniquenessBadge report={customCheckReport} />
              <p className="text-[11px] text-slate-400 mt-1">
                {customCheckReport.summary}
              </p>
            </div>
            {customCheckReport.status !== 'duplicate' && customCheckReport.status !== 'similar' && (
              <button
                type="button"
                onClick={() =>
                  void handleApplyRecommendedTitle(
                    'custom-checked-title',
                    customCheckInput.trim().startsWith('《')
                      ? customCheckInput.trim()
                      : `《${customCheckInput.trim()}》`,
                  )
                }
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white shrink-0"
              >
                设为项目标题
              </button>
            )}
          </div>
        )}
      </div>

      <div className="space-y-2">
        {activeBlueprint.recommendedTitles.length === 0 && (
          <p className="text-xs text-slate-400">暂无贴合剧情的可用短名，可在上方输入自己的书名查重。</p>
        )}
        {orderTitleIdeas(activeBlueprint.recommendedTitles, getReportForIdea).map((idea) => {
          const stripQuotes = (s: string): string => s.replace(/^《|》$/g, '').trim();
          const isCurrent = stripQuotes(idea.title) === stripQuotes(project.title);
          const report = getReportForIdea(idea);
          const isDuplicate = report?.status === 'duplicate';
          const isSimilar = report?.status === 'similar';
          const isReplacing = replacingTitleId === idea.id;

          return (
            <div
              key={idea.id}
              className={`p-3 rounded-xl border flex flex-wrap items-start justify-between gap-3 ${
                isDuplicate
                  ? 'bg-rose-500/5 border-rose-500/40'
                  : isCurrent
                    ? 'bg-accent/10 border-accent/50'
                    : 'bg-panel/80 border-border'
              }`}
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-100">
                    {idea.title}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[11px] bg-cyber/15 text-cyber border border-cyber/30">
                    {idea.angle}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-accent font-semibold">
                    {isShortBookTitle(idea.title) ? Array.from(bookTitleBody(idea.title)).length + ' 字' : '旧版候选'}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{idea.reason}</p>
                <TitleUniquenessBadge
                  report={report}
                  checking={checkingTitles && !report}
                />
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleReplaceConflictingTitle(idea)}
                  disabled={replacingTitleId !== null || batchReplacing || checkingTitles}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${
                    isDuplicate
                      ? 'bg-rose-500 hover:bg-rose-600 text-white'
                      : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40'
                  }`}
                >
                  {isReplacing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  {isReplacing ? '换名并查重…' : '按剧情换短名'}
                </button>

                {!isDuplicate && !isSimilar && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleApplyRecommendedTitle(idea.id, idea.title)
                    }
                    disabled={isCurrent || applyingTitleId === idea.id || batchReplacing || isReplacing}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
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
                    {isCurrent ? '当前项目标题' : '设为项目标题'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
