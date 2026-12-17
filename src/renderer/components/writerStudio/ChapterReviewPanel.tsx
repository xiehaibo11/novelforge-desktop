import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Wand2,
  X,
} from 'lucide-react';
import type { ReactElement } from 'react';
import type { ChapterReviewReport } from '@shared/types';
import { REVIEW_CATEGORY_LABEL } from './constants';

export interface ChapterReviewPanelProps {
  report: ChapterReviewReport;
  revising: boolean;
  onRevise: () => void;
  onClose: () => void;
}

export function ChapterReviewPanel({
  report,
  revising,
  onRevise,
  onClose,
}: ChapterReviewPanelProps): ReactElement {
  const scoreColor = (score: number): string =>
    score >= 82
      ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/35'
      : score >= 62
        ? 'text-amber-300 bg-amber-500/15 border-amber-500/35'
        : 'text-rose-300 bg-rose-500/15 border-rose-500/35';

  return (
    <div className="p-3.5 rounded-xl bg-panel/85 border border-cyber/40 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-cyber shrink-0" />
          <span className="font-semibold text-slate-100">
            主编审稿质检（{report.modeUsed === 'llm' ? 'LLM 深度审校' : '本地规则'}）
          </span>
          <span className={`px-2 py-0.5 rounded-md font-mono font-bold border ${scoreColor(report.overallScore)}`}>
            综合 {report.overallScore}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-surface border border-border text-[11px] text-slate-300 font-mono">
            标题贴合 {report.titleAlignmentScore}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-surface border border-border text-[11px] text-slate-300 font-mono">
            细节密度 {report.detailRichnessScore}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-surface border border-border text-[11px] text-slate-300 font-mono">
            设定一致 {report.consistencyScore}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {report.issues.length > 0 && (
            <button
              type="button"
              onClick={onRevise}
              disabled={revising}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-50"
            >
              {revising ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              一键按意见精修
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-surface"
            title="收起审稿报告"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <p className="text-[11px] text-slate-300 leading-relaxed">{report.verdict}</p>

      {report.warning && (
        <div className="flex items-center gap-1.5 text-[11px] text-amber-300">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{report.warning}</span>
        </div>
      )}

      {report.issues.length === 0 ? (
        <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>未发现明显跑偏、吃设定或概括偷懒问题，可点击「同步记忆账本」继续写下一章。</span>
        </div>
      ) : (
        <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
          {report.issues.map((iss, idx) => {
            const sevCls =
              iss.severity === 'high'
                ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                : iss.severity === 'medium'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  : 'bg-slate-500/15 text-slate-300 border-slate-500/35';
            return (
              <div
                key={`${iss.category}-${idx}`}
                className="p-2.5 rounded-lg bg-surface border border-border space-y-1 text-[11px]"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`px-1.5 py-0.5 rounded border font-semibold ${sevCls}`}>
                    {iss.severity === 'high' ? '硬伤' : iss.severity === 'medium' ? '建议修' : '提示'}
                  </span>
                  <span className="font-semibold text-cyber">
                    {REVIEW_CATEGORY_LABEL[iss.category]}
                  </span>
                  <span className="text-slate-400 truncate max-w-[280px]">{iss.excerpt}</span>
                </div>
                <p className="text-slate-200 leading-relaxed">{iss.problem}</p>
                <p className="text-emerald-300/90 leading-relaxed">改法：{iss.fixSuggestion}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
