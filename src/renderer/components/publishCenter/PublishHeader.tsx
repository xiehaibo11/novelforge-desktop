import { CalendarClock, QrCode, Settings2 } from 'lucide-react';
import type { Dispatch, ReactElement, SetStateAction } from 'react';
import type { ChapterItem, NovelProject } from '@shared/types';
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
          <span className="px-2.5 py-0.5 rounded-full text-xs font-mono tabular-nums bg-cyber/15 text-cyber border border-cyber/30">
            {project.title} · {chapters.length} 章 · {stats.totalWords.toLocaleString()} 字
          </span>
        </div>
        <p className="text-sm text-slate-400 mt-1">
          管理长篇分卷排期、发布前质检门禁，支持「官方作家后台持久登录分屏发布」与「开放标准 API（Webhook / WordPress / GitHub）一键连载发布」。
        </p>
      </div>

      {/* Sub-tab switcher */}
      <div className="inline-flex items-center p-1 rounded-xl bg-surface border border-border gap-1">
        {(
          [
            { id: 'schedule', label: '连载排期与批量发布', icon: <CalendarClock className="w-3.5 h-3.5" /> },
            {
              id: 'portal',
              label: `各大平台扫码登录 (${loggedInPlatformCount}/${PLATFORM_ORDER.length})`,
              icon: <QrCode className="w-3.5 h-3.5" />,
            },
            { id: 'connectors', label: '开放发布接口配置', icon: <Settings2 className="w-3.5 h-3.5" /> },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                active
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-panel'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
