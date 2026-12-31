import { AlertTriangle, Search, Unlock, X, ArrowDownUp } from 'lucide-react';
import { INITIAL_RENDER_COUNT } from './drawerHelpers';
import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { FanqieBookDirectoryResponse } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { IconButton } from '../ui/IconButton';
import { Input, inputVariants } from '../ui/Input';
import { ToggleChip } from '../ui/ToggleChip';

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
          <Input
            size="sm"
            aria-label="搜索章节"
            value={chapterQuery}
            onChange={(e) => {
              setChapterQuery(e.target.value);
              setRenderLimit(INITIAL_RENDER_COUNT);
            }}
            placeholder="搜索章节号或章节标题…"
            className="w-full pl-8 pr-7 py-1.5 rounded-lg"
          />
          {chapterQuery && (
            <IconButton size="sm" aria-label="清空章节搜索" onClick={() => setChapterQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2">
              <X className="w-3.5 h-3.5" />
            </IconButton>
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
            className={cn(inputVariants({ size: 'sm' }), 'w-auto max-w-[160px] py-1.5 rounded-lg text-slate-200')}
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
          <Badge tone="success" size="md" className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium">
            <Unlock className="w-3.5 h-3.5" />
            全部 {directory?.totalChapters ?? 0} 章已解锁
          </Badge>
        ) : (
          <ToggleChip size="md" tone="cyber" selected={freeOnly} onClick={() => setFreeOnly((prev) => !prev)} className="px-2.5 py-1.5 rounded-lg text-xs">
            仅看已解锁章节
          </ToggleChip>
        )}

        <Button variant="secondary" size="sm" onClick={() => setDescending((prev) => !prev)} className="px-2.5 py-1.5 rounded-lg text-xs text-slate-300">
          <ArrowDownUp className="w-3.5 h-3.5 text-cyber" />
          {descending ? '倒序（最新在前）' : '正序（首章在前）'}
        </Button>
      </div>

      {directory?.warning && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-warning/10 border border-warning/30 text-[11px] text-warning">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{directory.warning}</span>
        </div>
      )}
    </>
  );
}
