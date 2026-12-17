import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { BlueprintChapterFilterState } from './useBlueprintChapterFilter';
import type { LaunchFromBlueprintFn, LaunchModalState } from './useLaunchNovel';
import type { FusionBlueprint } from '@shared/types';
import { PenTool, Search } from 'lucide-react';

export interface BlueprintChaptersTabProps {
  readonly activeBlueprint: FusionBlueprint;
  readonly chapterFilter: BlueprintChapterFilterState;
  readonly onLaunchFromBlueprint?: LaunchFromBlueprintFn;
  readonly setLaunchModalState: Dispatch<SetStateAction<LaunchModalState | null>>;
}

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
              <span className="font-semibold text-slate-200">
                共 {activeBlueprint.goldenThreeChapters.length} 章原创细纲
              </span>
              {activeBlueprint.fullBookReference && activeBlueprint.referenceBookTitle && (
                <span className="px-2 py-0.5 rounded-md text-[11px] bg-cyber/15 text-cyber border border-cyber/30">
                  整书结构参考：《{activeBlueprint.referenceBookTitle.replace(/^《|》$/g, '')}》
                </span>
              )}
              {blueprintVolumes.length > 0 && (
                <span className="text-[11px] font-mono text-slate-400">
                  {blueprintVolumes.length} 卷
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={bpChapterQuery}
                  onChange={(e) => {
                    setBpChapterQuery(e.target.value);
                    setBpChapterPage(1);
                  }}
                  placeholder="搜章号/标题/关键词…"
                  className="pl-7 pr-2.5 py-1 rounded-lg bg-surface border border-border text-xs text-slate-100 placeholder:text-slate-500 w-44 focus:outline-none focus:border-cyber/60"
                />
              </div>
            </div>
          </div>

          {blueprintVolumes.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setBpChapterVolume('ALL');
                  setBpChapterPage(1);
                }}
                className={`px-2 py-0.5 rounded-md text-[11px] border transition-colors ${
                  bpChapterVolume === 'ALL'
                    ? 'bg-accent text-white border-accent font-semibold'
                    : 'bg-surface text-slate-400 border-border hover:text-slate-100'
                }`}
              >
                全部分卷 ({activeBlueprint.goldenThreeChapters.length})
              </button>
              {blueprintVolumes.map((vol) => (
                <button
                  key={vol}
                  type="button"
                  onClick={() => {
                    setBpChapterVolume(vol);
                    setBpChapterPage(1);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[11px] border transition-colors ${
                    bpChapterVolume === vol
                      ? 'bg-cyber/20 text-cyber border-cyber/45 font-semibold'
                      : 'bg-surface text-slate-400 border-border hover:text-slate-100'
                  }`}
                >
                  {vol}
                </button>
              ))}
            </div>
          )}

          {totalBpChapterPages > 1 && (
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px] text-slate-400">
              <span className="font-mono tabular-nums">
                显示第 {(safeBpChapterPage - 1) * BP_CHAPTERS_PER_PAGE + 1}–
                {Math.min(
                  safeBpChapterPage * BP_CHAPTERS_PER_PAGE,
                  filteredBlueprintChapters.length,
                )}{' '}
                条 / 共 {filteredBlueprintChapters.length} 章
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeBpChapterPage <= 1}
                  onClick={() => setBpChapterPage((p) => Math.max(1, p - 1))}
                  className="px-2 py-0.5 rounded bg-surface border border-border text-slate-200 disabled:opacity-40"
                >
                  上一页
                </button>
                <span className="font-mono tabular-nums text-slate-200">
                  {safeBpChapterPage} / {totalBpChapterPages}
                </span>
                <button
                  type="button"
                  disabled={safeBpChapterPage >= totalBpChapterPages}
                  onClick={() =>
                    setBpChapterPage((p) => Math.min(totalBpChapterPages, p + 1))
                  }
                  className="px-2 py-0.5 rounded bg-surface border border-border text-slate-200 disabled:opacity-40"
                >
                  下一页
                </button>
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
                <span className="px-2.5 py-1 rounded-lg bg-accent/15 text-accent border border-accent/30 font-mono tabular-nums text-xs font-bold">
                  第 {chapter.chapterNo} 章
                </span>
                {chapter.volumeName && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] bg-cyber/12 text-cyber border border-cyber/30">
                    {chapter.volumeName}
                  </span>
                )}
                <h3 className="text-sm font-semibold text-slate-100">{chapter.title}</h3>
              </div>
              {chapter.referenceHint && (
                <p className="text-[11px] text-slate-400 pl-0.5">
                  {chapter.referenceHint}
                </p>
              )}
            </div>
            {onLaunchFromBlueprint && (
              <button
                type="button"
                onClick={() =>
                  setLaunchModalState({
                    blueprint: activeBlueprint,
                    startChapterNo: chapter.chapterNo,
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-accent/15 hover:bg-accent/25 text-accent border border-accent/40 transition-colors shrink-0"
              >
                <PenTool className="w-3 h-3" />
                导入并去写本章 (4000字)
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-lg bg-surface border border-border/80 space-y-1">
              <span className="text-cyber font-semibold block">开篇 Hook</span>
              <p className="text-slate-300 leading-relaxed">{chapter.hook}</p>
            </div>
            <div className="p-3 rounded-lg bg-surface border border-border/80 space-y-1">
              <span className="text-amber-300 font-semibold block">核心冲突</span>
              <p className="text-slate-300 leading-relaxed">{chapter.conflict}</p>
            </div>
            <div className="p-3 rounded-lg bg-surface border border-border/80 space-y-1">
              <span className="text-emerald-300 font-semibold block">高燃爽点</span>
              <p className="text-slate-300 leading-relaxed">{chapter.payoff}</p>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-canvas/80 border border-accent/25 flex items-start gap-2 text-xs">
            <span className="px-1.5 py-0.5 rounded bg-accent/20 text-orange-200 font-semibold shrink-0">
              爆梗台词
            </span>
            <span className="text-slate-200 italic leading-relaxed">
              {chapter.memeLine}
            </span>
          </div>
        </article>
      ))}
    </div>
  );
}
