import { CalendarClock, QrCode, Settings2 } from 'lucide-react';
import type { Dispatch, ReactElement, SetStateAction } from 'react';
import type { ChapterItem, NovelProject } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Tabs, TabsList, TabsTrigger } from '../ui/Tabs';
import { PLATFORM_ORDER } from './constants';
import type { PublishStats, PublishSubTab } from './types';

export interface PublishHeaderProps {
  readonly project: NovelProject;
  readonly chapters: ChapterItem[];
  readonly stats: PublishStats;
  readonly loggedInPlatformCount: number;
  readonly subTab: PublishSubTab;
  readonly setSubTab: Dispatch<SetStateAction<PublishSubTab>>;
}

export function PublishHeader({
  project,
  chapters,
  stats,
  loggedInPlatformCount,
  subTab,
  setSubTab,
}: PublishHeaderProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">
            小说连载与一键发布中心
          </h1>
          <Badge tone="cyber" size="md" pill className="px-2.5 font-mono tabular-nums font-normal">
            {project.title} · {chapters.length} 章 · {stats.totalWords.toLocaleString()} 字
          </Badge>
        </div>
        <p className="text-sm text-slate-400 mt-1">
          管理长篇分卷排期、发布前质检门禁，支持「官方作家后台持久登录分屏发布」与「开放标准 API（Webhook / WordPress / GitHub）一键连载发布」。
        </p>
      </div>

      {/* Sub-tab switcher */}
      <Tabs value={subTab} onValueChange={setSubTab}>
        <TabsList variant="segmented" aria-label="发布中心分区">
          <TabsTrigger value="schedule" className="inline-flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5" />
            连载排期与批量发布
          </TabsTrigger>
          <TabsTrigger value="portal" className="inline-flex items-center gap-1.5">
            <QrCode className="w-3.5 h-3.5" />
            各大平台扫码登录 ({loggedInPlatformCount}/{PLATFORM_ORDER.length})
          </TabsTrigger>
          <TabsTrigger value="connectors" className="inline-flex items-center gap-1.5">
            <Settings2 className="w-3.5 h-3.5" />
            开放发布接口配置
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
