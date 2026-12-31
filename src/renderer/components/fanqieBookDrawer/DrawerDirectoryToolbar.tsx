import { Download, RefreshCw, Clock, ListOrdered, Unlock } from 'lucide-react';
import { formatShortDate } from './drawerHelpers';
import type { ReactElement } from 'react';
import type { FanqieAuthSessionStatus, FanqieBookDirectoryResponse } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';

export interface DrawerDirectoryToolbarProps {
  directory: FanqieBookDirectoryResponse | null;
  updateCadence: string | null;
  exportingDir: boolean;
  loading: boolean;
  handleExportDirectory: () => Promise<void>;
  loadDirectory: (forceRefresh: boolean) => Promise<void>;
  allChaptersUnlocked: boolean;
  authStatus: FanqieAuthSessionStatus | null;
}

/** 章节目录统计与导出、刷新按钮 */
export function DrawerDirectoryToolbar({
  directory,
  updateCadence,
  exportingDir,
  loading,
  handleExportDirectory,
  loadDirectory,
  allChaptersUnlocked,
  authStatus,
}: DrawerDirectoryToolbarProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100">
          <ListOrdered className="w-4 h-4 text-accent" />
          公开章节目录
        </span>
        {directory && (
          <>
            <Badge tone="neutral" size="sm" className="px-2 py-0.5 rounded-md font-mono tabular-nums text-[11px] text-slate-200">
              共 {directory.totalChapters} 章
            </Badge>
            <Badge tone="success" size="sm" className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono tabular-nums text-[11px]">
              {allChaptersUnlocked && <Unlock className="w-3 h-3" />}
              {allChaptersUnlocked
                ? authStatus?.loggedIn
                  ? `VIP 全本已解锁（${directory.totalChapters}章）`
                  : `全本已解锁（${directory.totalChapters}章）`
                : `已解锁 ${directory.freePreviewCount} 章`}
            </Badge>
            {updateCadence && (
              <Badge tone="cyber" size="sm" className="px-2 py-0.5 rounded-md font-mono tabular-nums text-[11px]">
                {updateCadence}
              </Badge>
            )}
            {directory.latestUpdatedAt && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400">
                <Clock className="w-3 h-3" />
                更新 {formatShortDate(directory.latestUpdatedAt)}
              </span>
            )}
          </>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          variant="secondary"
          size="xs"
          onClick={() => void handleExportDirectory()}
          disabled={exportingDir || !directory || directory.chapters.length === 0}
          className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-300"
        >
          {exportingDir ? <Spinner className="w-3 h-3" /> : <Download className="w-3 h-3 text-cyber" />}
          导出目录
        </Button>
        <Button
          variant="secondary"
          size="xs"
          onClick={() => void loadDirectory(true)}
          disabled={loading}
          title="重新从番茄公开目录接口拉取最新章节"
          className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-300"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin text-accent' : ''}`} />
          刷新
        </Button>
      </div>
    </div>
  );
}
