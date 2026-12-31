import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { BlueprintChapterFilterState } from './useBlueprintChapterFilter';
import type { LaunchFromBlueprintFn, LaunchModalState } from './useLaunchNovel';
import type { FusionBlueprint } from '@shared/types';
import { PenTool, Search } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { ToggleChip } from '../ui/ToggleChip';

export interface BlueprintChaptersTabProps {
  readonly activeBlueprint: FusionBlueprint;
  readonly chapterFilter: BlueprintChapterFilterState;
  readonly onLaunchFromBlueprint?: LaunchFromBlueprintFn;
  readonly setLaunchModalState: Dispatch<SetStateAction<LaunchModalState | null>>;
}

// 没选中的分卷：筛选栏底色是灰的，用白底才分得开
const VOLUME_IDLE_CLASS = 'bg-surface text-slate-400 font-normal hover:text-slate-100';
const PAGER_CLASS = 'px-2 py-0.5 rounded bg-surface font-normal';

/** 分章细纲：超过 10 章时带搜索、分卷筛选和翻页 */
export function BlueprintChaptersTab({
  activeBlueprint,
  chapterFilter,
  onLaunchFromBlueprint,
  setLaunchModalState,
}: BlueprintChaptersTabProps): ReactElement {
  const { bpChapterVolume, setBpChapterVolume, bpChapterQuery, setBpChapterQuery, setBpChapterPage, blueprintVolumes, filteredBlueprintChapters, BP_CHAPTERS_PER_PAGE, totalBpChapterPages, safeBpChapterPage, pagedBlueprintChapters } = chapterFilter;
  return (
    <div className="space-y-3.5">
      {activeBlueprint.goldenThreeChapters.length > 10 && (
        <div className="p-3 rounded-xl bg-panel/75 border border-border space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-200">共 {activeBlueprint.goldenThreeChapters.length} 章原创细纲</span>
              {activeBlueprint.fullBookReference && activeBlueprint.referenceBookTitle && (
                <Badge tone="cyber" size="sm" className="shrink font-normal">
                  整书结构参考：《{activeBlueprint.referenceBookTitle.replace(/^《|》$/g, '')}》
                </Badge>
              )}
              {blueprintVolumes.length > 0 && (
                <span className="text-[11px] font-mono text-slate-400">{blueprintVolumes.length} 卷</span>
              )}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                size="xs"
                aria-label="搜索章节"
                value={bpChapterQuery}
                onChange={(e) => {
                  setBpChapterQuery(e.target.value);
                  setBpChapterPage(1);
                }}
                placeholder="搜章号/标题/关键词…"
                className="w-44 pl-7 bg-surface text-xs"
              />
            </div>
          </div>

          {blueprintVolumes.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              <ToggleChip
                size="sm"
                tone="accent"
                selected={bpChapterVolume === 'ALL'}
                onClick={() => {
                  setBpChapterVolume('ALL');
                  setBpChapterPage(1);
                }}
                className={bpChapterVolume === 'ALL' ? undefined : VOLUME_IDLE_CLASS}
              >
                全部分卷 ({activeBlueprint.goldenThreeChapters.length})
              </ToggleChip>
              {blueprintVolumes.map((vol) => (
                <ToggleChip
                  key={vol}
                  size="sm"
                  selected={bpChapterVolume === vol}
                  onClick={() => {
                    setBpChapterVolume(vol);
                    setBpChapterPage(1);
                  }}
                  className={bpChapterVolume === vol ? undefined : VOLUME_IDLE_CLASS}
                >
                  {vol}
                </ToggleChip>
              ))}
            </div>
          )}

          {totalBpChapterPages > 1 && (
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px] text-slate-400">
              <span className="font-mono tabular-nums">
                显示第 {(safeBpChapterPage - 1) * BP_CHAPTERS_PER_PAGE + 1}–
                {Math.min(safeBpChapterPage * BP_CHAPTERS_PER_PAGE, filteredBlueprintChapters.length)} 条 / 共{' '}
                {filteredBlueprintChapters.length} 章
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  size="xs"
                  disabled={safeBpChapterPage <= 1}
                  onClick={() => setBpChapterPage((p) => Math.max(1, p - 1))}
                  className={PAGER_CLASS}
                >
                  上一页
                </Button>
                <span className="font-mono tabular-nums text-slate-200">
                  {safeBpChapterPage} / {totalBpChapterPages}
                </span>
                <Button
                  size="xs"
                  disabled={safeBpChapterPage >= totalBpChapterPages}
                  onClick={() => setBpChapterPage((p) => Math.min(totalBpChapterPages, p + 1))}
                  className={PAGER_CLASS}
                >
                  下一页
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {pagedBlueprintChapters.map((chapter) => (
        <article
          key={`${activeBlueprint.id}-ch-${chapter.chapterNo}`}
          className="p-4 rounded-xl bg-panel/80 border border-border space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent" size="md" className="py-1 font-mono tabular-nums font-bold">
                  第 {chapter.chapterNo} 章
                </Badge>
                {chapter.volumeName && (
                  <Badge tone="cyber" size="sm" className="shrink font-normal">
                    {chapter.volumeName}
                  </Badge>
                )}
                <h3 className="text-sm font-semibold text-slate-100">{chapter.title}</h3>
              </div>
              {chapter.referenceHint && <p className="text-[11px] text-slate-400 pl-0.5">{chapter.referenceHint}</p>}
            </div>
            {onLaunchFromBlueprint && (
              <Button
                variant="tinted"
                tone="accent"
                size="xs"
                onClick={() => setLaunchModalState({ blueprint: activeBlueprint, startChapterNo: chapter.chapterNo })}
                className="gap-1 shrink-0"
              >
                <PenTool className="w-3 h-3" />
                导入并去写本章 (4000字)
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-lg bg-surface border border-border/80 space-y-1">
              <span className="text-cyber-ink font-semibold block">开篇 Hook</span>
              <p className="text-slate-300 leading-relaxed">{chapter.hook}</p>
            </div>
            <div className="p-3 rounded-lg bg-surface border border-border/80 space-y-1">
              <span className="text-warning font-semibold block">核心冲突</span>
              <p className="text-slate-300 leading-relaxed">{chapter.conflict}</p>
            </div>
            <div className="p-3 rounded-lg bg-surface border border-border/80 space-y-1">
              <span className="text-success font-semibold block">高燃爽点</span>
              <p className="text-slate-300 leading-relaxed">{chapter.payoff}</p>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-canvas/80 border border-accent/25 flex items-start gap-2 text-xs">
            <Badge tone="accent" className="text-xs font-semibold">
              爆梗台词
            </Badge>
            <span className="text-slate-200 italic leading-relaxed">{chapter.memeLine}</span>
          </div>
        </article>
      ))}
    </div>
  );
}
