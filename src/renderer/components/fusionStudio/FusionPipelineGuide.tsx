import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { LaunchFromBlueprintFn, LaunchModalState } from './useLaunchNovel';
import type { DeconstructedBook, FusionBlueprint } from '@shared/types';
import { ArrowRight } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';

export interface FusionPipelineGuideProps {
  readonly deconstructedBooks: DeconstructedBook[];
  readonly fusionHistory: FusionBlueprint[];
  readonly activeBlueprint: FusionBlueprint | null;
  readonly onLaunchFromBlueprint?: LaunchFromBlueprintFn;
  readonly setLaunchModalState: Dispatch<SetStateAction<LaunchModalState | null>>;
  readonly onNavigateToWriter?: () => void;
}

// 步骤标签比普通标签大一号，和后两步的按钮等高
const STEP_CLASS = 'gap-1.5 py-1.5 rounded-xl';

/** 四步流程条：选书拆书 → 融书出蓝图 → 立项 → 写作 */
export function FusionPipelineGuide({
  deconstructedBooks,
  fusionHistory,
  activeBlueprint,
  onLaunchFromBlueprint,
  setLaunchModalState,
  onNavigateToWriter,
}: FusionPipelineGuideProps): ReactElement {
  const canLaunch = Boolean(activeBlueprint && onLaunchFromBlueprint);
  return (
    <div className="p-3.5 rounded-2xl bg-surface border border-border flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge
          size="md"
          tone={deconstructedBooks.length > 0 ? 'success' : 'neutral'}
          className={cn(STEP_CLASS, deconstructedBooks.length === 0 && 'bg-panel text-slate-400')}
        >
          <span className="font-mono font-bold">①</span>
          <span className="font-semibold">选书拆书</span>
          <span className="font-mono text-[11px] opacity-80">({deconstructedBooks.length}本)</span>
        </Badge>
        <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        <Badge size="md" tone={fusionHistory.length > 0 ? 'success' : 'accent'} className={STEP_CLASS}>
          <span className="font-mono font-bold">②</span>
          <span className="font-semibold">融书出蓝图</span>
          <span className="font-mono text-[11px] opacity-80">({fusionHistory.length}份)</span>
        </Badge>
        <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        <Button
          variant={canLaunch ? 'primary' : 'secondary'}
          disabled={!canLaunch}
          onClick={() => {
            if (activeBlueprint) {
              setLaunchModalState({ blueprint: activeBlueprint, startChapterNo: 1 });
            }
          }}
          className={cn('rounded-xl font-semibold', canLaunch ? 'border border-accent shadow-sm' : 'cursor-not-allowed')}
        >
          <span className="font-mono font-bold">③</span>
          <span>一键立项进写书</span>
        </Button>
        <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        <Button variant="tinted" onClick={() => onNavigateToWriter?.()} className="px-2.5 rounded-xl">
          <span className="font-mono font-bold">④</span>
          <span>4000字四幕成章 &amp; 去AI味</span>
        </Button>
      </div>

      <span className="text-[11px] text-slate-400">
        {activeBlueprint
          ? '已有融书蓝图！点步骤 ③ 即可自动建书并把书名、角色卡、伏笔与全章细纲送进写作工坊'
          : '先勾选左侧拆书并生成 1 份融书蓝图，随后即可一键立项开始写 4000 字正文'}
      </span>
    </div>
  );
}
