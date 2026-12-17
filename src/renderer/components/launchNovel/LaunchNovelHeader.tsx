import type { ReactElement } from 'react';
import { PenTool, X } from 'lucide-react';
import type { FusionBlueprint } from '@shared/types';

export interface LaunchNovelHeaderProps {
  readonly blueprint: FusionBlueprint;
  readonly targetChapterWords: number;
  readonly launching: boolean;
  readonly onClose: () => void;
}

export function LaunchNovelHeader({ blueprint, targetChapterWords, launching, onClose }: LaunchNovelHeaderProps): ReactElement {
  return (
    <div className="px-5 py-4 border-b border-border bg-panel/70 flex items-start justify-between gap-3">
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-accent/15 border border-accent/35 flex items-center justify-center shrink-0">
          <PenTool className="w-5 h-5 text-accent" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-100 flex flex-wrap items-center gap-2">
            <span>一键立项，进入小说写作工坊</span>
            {blueprint.fullBookReference && (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-cyber/15 text-cyber border border-cyber/35">
                整书全章参考 · {blueprint.goldenThreeChapters.length} 章
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
            将当前融书蓝图的书名、世界观、金手指、角色圣经、伏笔台账与全部{' '}
            <span className="font-mono text-cyber font-semibold">
              {blueprint.goldenThreeChapters.length}
            </span>{' '}
            章细纲完整同步到写作工坊，直接开写单章{' '}
            <span className="font-mono text-accent font-semibold">{targetChapterWords}</span>{' '}
            字正文。
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        disabled={launching}
        aria-label="关闭弹窗"
        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-surface transition-colors disabled:opacity-40"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
