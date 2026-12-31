import { CheckCircle2, ClipboardCheck, Wand2, X } from 'lucide-react';
import type { ReactElement } from 'react';
import type { ChapterReviewReport } from '@shared/types';
import { Badge } from '../ui/Badge';
import type { BadgeTone } from '../ui/Badge';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Spinner } from '../ui/Spinner';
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
  const scoreTone = (score: number): BadgeTone => (score >= 82 ? 'success' : score >= 62 ? 'warning' : 'danger');

  return (
    <div className="p-3.5 rounded-xl bg-panel/85 border border-cyber/40 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-cyber-ink shrink-0" />
          <span className="font-semibold text-slate-100">
            AI 主编审稿
          </span>
          <Badge tone={scoreTone(report.overallScore)} size="sm" className="text-xs font-mono font-bold">
            综合 {report.overallScore}
          </Badge>
          <Badge className="text-[11px] font-mono font-normal">标题贴合 {report.titleAlignmentScore}</Badge>
          <Badge className="text-[11px] font-mono font-normal">细节密度 {report.detailRichnessScore}</Badge>
          <Badge className="text-[11px] font-mono font-normal">设定一致 {report.consistencyScore}</Badge>
        </div>

        <div className="flex items-center gap-1.5">
          {report.issues.length > 0 && (
            <Button variant="primary" onClick={onRevise} disabled={revising} className="py-1 gap-1">
              {revising ? <Spinner /> : <Wand2 className="w-3.5 h-3.5" />}
              一键按意见精修
            </Button>
          )}
          <IconButton size="sm" aria-label="收起审稿报告" onClick={onClose} className="rounded-md">
            <X className="w-3.5 h-3.5" />
          </IconButton>
        </div>
      </div>

      <p className="text-[11px] text-slate-300 leading-relaxed">{report.verdict}</p>

      {report.issues.length === 0 ? (
        <div className="flex items-center gap-1.5 text-[11px] text-success">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>未发现明显跑偏、吃设定或概括偷懒问题，可点击「同步记忆账本」继续写下一章。</span>
        </div>
      ) : (
        <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
          {report.issues.map((iss, idx) => {
            const sevTone: BadgeTone = iss.severity === 'high' ? 'danger' : iss.severity === 'medium' ? 'warning' : 'neutral';
            return (
              <div
                key={`${iss.category}-${idx}`}
                className="p-2.5 rounded-lg bg-surface border border-border space-y-1 text-[11px]"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={sevTone} className="text-[11px] font-semibold">
                    {iss.severity === 'high' ? '硬伤' : iss.severity === 'medium' ? '建议修' : '提示'}
                  </Badge>
                  <span className="font-semibold text-cyber-ink">
                    {REVIEW_CATEGORY_LABEL[iss.category]}
                  </span>
                  <span className="text-slate-400 truncate max-w-[280px]">{iss.excerpt}</span>
                </div>
                <p className="text-slate-200 leading-relaxed">{iss.problem}</p>
                <p className="text-success leading-relaxed">改法：{iss.fixSuggestion}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
