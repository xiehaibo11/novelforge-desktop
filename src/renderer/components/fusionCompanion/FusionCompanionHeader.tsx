import type { ReactElement } from 'react';
import { GitMerge, X } from 'lucide-react';
import type { FusionRecommendRequest, FusionRecommendResponse } from '@shared/types';

export interface FusionCompanionHeaderProps {
  readonly seedBook: FusionRecommendRequest['seedBook'];
  readonly response: FusionRecommendResponse | null;
  readonly submitting: boolean;
  readonly onClose: () => void;
}

export function FusionCompanionHeader({
  seedBook,
  response,
  submitting,
  onClose,
}: FusionCompanionHeaderProps): ReactElement {
  return (
    <>
      {/* Header */}
      <div className="px-5 py-4 border-b border-border bg-surface flex items-start justify-between gap-4 shrink-0">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-accent/15 border border-accent/35 flex items-center justify-center shrink-0">
              <GitMerge className="w-4 h-4 text-accent" />
            </div>
            <h2 className="text-base font-bold text-slate-100">智能推荐相近融书搭档</h2>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-cyber/15 text-cyber border border-cyber/30">
              主书：《{seedBook.title.replace(/^《|》$/g, '')}》
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>{seedBook.author}</span>
            <span>·</span>
            <span className="text-cyber font-medium">{seedBook.category}</span>
            {response && response.matchedCategoryNames.length > 0 && (
              <>
                <span>·</span>
                <span>已检索相似赛道：{response.matchedCategoryNames.join(' / ')}</span>
              </>
            )}
          </div>
        </div>
  
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="关闭推荐窗口"
          className="p-1.5 rounded-lg bg-panel hover:bg-canvas text-slate-400 hover:text-slate-100 border border-border shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </>
  );
}
