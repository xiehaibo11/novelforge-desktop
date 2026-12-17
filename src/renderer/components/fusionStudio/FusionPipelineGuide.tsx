import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { LaunchFromBlueprintFn, LaunchModalState } from './useLaunchNovel';
import type { DeconstructedBook, FusionBlueprint } from '@shared/types';
import { ArrowRight } from 'lucide-react';

export interface FusionPipelineGuideProps {
  readonly deconstructedBooks: DeconstructedBook[];
  readonly fusionHistory: FusionBlueprint[];
  readonly activeBlueprint: FusionBlueprint | null;
  readonly onLaunchFromBlueprint?: LaunchFromBlueprintFn;
  readonly setLaunchModalState: Dispatch<SetStateAction<LaunchModalState | null>>;
  readonly onNavigateToWriter?: () => void;
}

export function FusionPipelineGuide({
  deconstructedBooks,
  fusionHistory,
  activeBlueprint,
  onLaunchFromBlueprint,
  setLaunchModalState,
  onNavigateToWriter,
}: FusionPipelineGuideProps): ReactElement {
  return (
    <>
      {/* 4-Step Full Creation Pipeline Guide Bar */}
      <div className="p-3.5 rounded-2xl bg-surface border border-border flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border ${
              deconstructedBooks.length > 0
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                : 'bg-panel border-border text-slate-400'
            }`}
          >
            <span className="font-mono font-bold">①</span>
            <span className="font-semibold">选书拆书</span>
            <span className="font-mono text-[11px] opacity-80">({deconstructedBooks.length}本)</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border ${
              fusionHistory.length > 0
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                : 'bg-accent/15 border-accent/40 text-accent'
            }`}
          >
            <span className="font-mono font-bold">②</span>
            <span className="font-semibold">融书出蓝图</span>
            <span className="font-mono text-[11px] opacity-80">({fusionHistory.length}份)</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <button
            type="button"
            disabled={!activeBlueprint || !onLaunchFromBlueprint}
            onClick={() => {
              if (activeBlueprint) {
                setLaunchModalState({ blueprint: activeBlueprint, startChapterNo: 1 });
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-semibold transition-all ${
              activeBlueprint && onLaunchFromBlueprint
                ? 'bg-accent text-white border-accent shadow-sm hover:bg-orange-500 cursor-pointer'
                : 'bg-panel border-border text-slate-500 cursor-not-allowed'
            }`}
          >
            <span className="font-mono font-bold">③</span>
            <span>一键立项进写书</span>
          </button>
          <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <button
            type="button"
            onClick={() => onNavigateToWriter?.()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border bg-cyber/10 border-cyber/35 text-cyber hover:bg-cyber/20 font-semibold transition-colors"
          >
            <span className="font-mono font-bold">④</span>
            <span>4000字四幕成章 &amp; 去AI味</span>
          </button>
        </div>

        <span className="text-[11px] text-slate-400">
          {activeBlueprint
            ? '已有融书蓝图！点步骤 ③ 即可自动建书并把书名、角色卡、伏笔与全章细纲送进写作工坊'
            : '先勾选左侧拆书并生成 1 份融书蓝图，随后即可一键立项开始写 4000 字正文'}
        </span>
      </div>
    </>
  );
}
