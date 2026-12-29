// 对话内嵌候选书名与全网深度查重结果交互卡（纯展示组件）。
import type { ReactElement } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { TitleCandidateCardItem, TitleUniquenessReport } from '@shared/types';
import { TitleUniquenessBadge } from '../TitleUniquenessBadge';

export interface ChatTitleCandidatesCardProps {
  readonly items: readonly TitleCandidateCardItem[];
  readonly onPickTitle: (title: string, report?: TitleUniquenessReport) => void;
}

export function ChatTitleCandidatesCard({
  items,
  onPickTitle,
}: ChatTitleCandidatesCardProps): ReactElement {
  return (
    <div className="rounded-xl border border-cyber/35 bg-canvas/85 p-3 space-y-2">
      <div className="text-xs font-semibold text-slate-100 flex items-center justify-between">
        <span>
          候选书名与全网深度查重（<span className="font-mono tabular-nums">{items.length}</span> 个）
        </span>
        <span className="text-[11px] font-normal text-slate-400">点击即可填入左侧书名</span>
      </div>
      <div className="space-y-1.5">
        {items.map((item) => (
          <div
            key={item.title}
            className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-panel border border-border"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-100">{item.title}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface text-slate-400 border border-border">
                  {item.angle}
                </span>
                {item.report && <TitleUniquenessBadge report={item.report} />}
              </div>
              {item.sourceLeakWarning && (
                <p className="text-[11px] text-amber-300 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  {item.sourceLeakWarning}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onPickTitle(item.title, item.report)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 shrink-0"
            >
              选用此书名
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
