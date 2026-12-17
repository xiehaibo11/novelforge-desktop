import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { LaunchFromBlueprintFn, LaunchModalState } from './useLaunchNovel';
import type { DeconstructedBook, FusionBlueprint } from '@shared/types';
import { ArrowRight, PenTool, Radar } from 'lucide-react';

export interface FusionStudioHeaderProps {
  readonly deconstructedBooks: DeconstructedBook[];
  readonly fusionHistory: FusionBlueprint[];
  readonly activeBlueprint: FusionBlueprint | null;
  readonly onLaunchFromBlueprint?: LaunchFromBlueprintFn;
  readonly setLaunchModalState: Dispatch<SetStateAction<LaunchModalState | null>>;
  readonly onNavigateToFanqie: () => void;
}

export function FusionStudioHeader({
  deconstructedBooks,
  fusionHistory,
  activeBlueprint,
  onLaunchFromBlueprint,
  setLaunchModalState,
  onNavigateToFanqie,
}: FusionStudioHeaderProps): ReactElement {
  return (
    <>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-100">拆书与融书工作台</h1>
            <span className="px-2 py-0.5 rounded-full text-xs font-mono tabular-nums bg-cyber/15 text-cyber border border-cyber/30">
              已入库 {deconstructedBooks.length} 本 · 历史蓝图 {fusionHistory.length} 份
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            勾选拆书资产 → 生成融书蓝图 → 一键立项进入写作工坊，按 4000 字/章四幕引擎直接成稿。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeBlueprint && onLaunchFromBlueprint && (
            <button
              type="button"
              onClick={() =>
                setLaunchModalState({ blueprint: activeBlueprint, startChapterNo: 1 })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-md shadow-accent/20 transition-all"
            >
              <PenTool className="w-4 h-4" />
              一键立项去写小说（4000字/章）
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onNavigateToFanqie}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-panel hover:bg-panel/80 text-slate-200 border border-border transition-colors"
          >
            <Radar className="w-4 h-4 text-accent" />
            去番茄雷达抓书
          </button>
        </div>
      </div>
    </>
  );
}
