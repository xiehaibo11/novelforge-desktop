import { AlertTriangle, Search, Unlock, X, ArrowDownUp } from 'lucide-react';
import { INITIAL_RENDER_COUNT } from './drawerHelpers';
import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { FanqieBookDirectoryResponse } from '@shared/types';

export interface DrawerFilterRowProps {
  chapterQuery: string;
  setChapterQuery: Dispatch<SetStateAction<string>>;
  setRenderLimit: Dispatch<SetStateAction<number>>;
  selectedVolume: string;
  setSelectedVolume: Dispatch<SetStateAction<string>>;
  directory: FanqieBookDirectoryResponse | null;
  freeOnly: boolean;
  setFreeOnly: Dispatch<SetStateAction<boolean>>;
  descending: boolean;
  setDescending: Dispatch<SetStateAction<boolean>>;
  allChaptersUnlocked: boolean;
}

/** 章节搜索、分卷筛选、试读筛选、排序与目录警告 */
export function DrawerFilterRow({
  chapterQuery,
  setChapterQuery,
  setRenderLimit,
  selectedVolume,
  setSelectedVolume,
  directory,
  freeOnly,
  setFreeOnly,
  descending,
  setDescending,
  allChaptersUnlocked,
}: DrawerFilterRowProps): ReactElement {
  return (
    <>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={chapterQuery}
                  onChange={(e) => {
                    setChapterQuery(e.target.value);
                    setRenderLimit(INITIAL_RENDER_COUNT);
                  }}
                  placeholder="搜索章节号或章节标题…"
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60"
                />
                {chapterQuery && (
                  <button
                    type="button"
                    onClick={() => setChapterQuery('')}
                    aria-label="清空章节搜索"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {directory && directory.volumes.length > 1 && (
                <select
                  value={selectedVolume}
                  onChange={(e) => {
                    setSelectedVolume(e.target.value);
                    setRenderLimit(INITIAL_RENDER_COUNT);
                  }}
                  aria-label="筛选分卷"
                  className="px-2.5 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-200 focus:outline-none focus:border-accent/60 max-w-[160px]"
                >
                  <option value="ALL">全部分卷 ({directory.volumes.length})</option>
                  {directory.volumes.map((vol) => (
                    <option key={vol} value={vol}>
                      {vol}
                    </option>
                  ))}
                </select>
              )}

              {allChaptersUnlocked ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/12 text-emerald-300 border border-emerald-500/35">
                  <Unlock className="w-3.5 h-3.5" />
                  全部 {directory?.totalChapters ?? 0} 章已解锁
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setFreeOnly((prev) => !prev)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    freeOnly
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/45'
                      : 'bg-panel text-slate-300 border-border hover:border-slate-500'
                  }`}
                >
                  仅看已解锁章节
                </button>
              )}

              <button
                type="button"
                onClick={() => setDescending((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors"
              >
                <ArrowDownUp className="w-3.5 h-3.5 text-cyber" />
                {descending ? '倒序（最新在前）' : '正序（首章在前）'}
              </button>
            </div>

            {directory?.warning && (
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{directory.warning}</span>
              </div>
            )}
    </>
  );
}
