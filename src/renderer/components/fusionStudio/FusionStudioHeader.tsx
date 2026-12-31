import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { LaunchFromBlueprintFn, LaunchModalState } from './useLaunchNovel';
import type { DeconstructedBook, FusionBlueprint } from '@shared/types';
import { ArrowRight, PenTool, Radar } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export interface FusionStudioHeaderProps {
  readonly deconstructedBooks: DeconstructedBook[];
  readonly fusionHistory: FusionBlueprint[];
  readonly activeBlueprint: FusionBlueprint | null;
  readonly onLaunchFromBlueprint?: LaunchFromBlueprintFn;
  readonly setLaunchModalState: Dispatch<SetStateAction<LaunchModalState | null>>;
  readonly onNavigateToFanqie: () => void;
}

/** 融书台页头：标题、库存数量和两个入口按钮 */
export function FusionStudioHeader({
  deconstructedBooks,
  fusionHistory,
  activeBlueprint,
  onLaunchFromBlueprint,
  setLaunchModalState,
  onNavigateToFanqie,
}: FusionStudioHeaderProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">拆书与融书工作台</h1>
          <Badge tone="cyber" size="md" pill className="px-2 font-mono tabular-nums font-normal">
            已入库 {deconstructedBooks.length} 本 · 历史蓝图 {fusionHistory.length} 份
          </Badge>
        </div>
        <p className="text-sm text-slate-400 mt-1">
          勾选拆书资产 → 生成融书蓝图 → 一键立项进入写作工坊，按 4000 字/章四幕引擎直接成稿。
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {activeBlueprint && onLaunchFromBlueprint && (
          <Button
            variant="primary"
            size="md"
            onClick={() => setLaunchModalState({ blueprint: activeBlueprint, startChapterNo: 1 })}
            className="px-4 shadow-md shadow-accent/20"
          >
            <PenTool className="w-4 h-4" />
            一键立项去写小说（4000字/章）
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        )}
        <Button size="md" onClick={onNavigateToFanqie} className="rounded-lg">
          <Radar className="w-4 h-4 text-accent-ink" />
          去番茄雷达抓书
        </Button>
      </div>
    </div>
  );
}
