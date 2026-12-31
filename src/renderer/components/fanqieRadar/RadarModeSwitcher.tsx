import type { ReactElement } from 'react';
import { Tabs, TabsList, TabsTrigger } from '../ui/Tabs';
import type { RadarMode } from './types';

export interface RadarModeSwitcherProps {
  readonly radarMode: RadarMode;
  readonly handleModeSwitch: (nextMode: RadarMode) => void;
}

const MODE_TABS = [
  { id: 'ranking', label: '官方全榜单', desc: '3频道 × 6榜' },
  { id: 'category', label: '31大分类子榜', desc: '按题材深挖' },
  { id: 'search', label: '公开搜书 API', desc: '全库关键词检索' },
  { id: 'batch', label: '一键全公开 API 批量聚合', desc: '多榜去重+趋势统计' },
] as const satisfies readonly { readonly id: RadarMode; readonly label: string; readonly desc: string }[];

export function RadarModeSwitcher({
  radarMode,
  handleModeSwitch,
}: RadarModeSwitcherProps): ReactElement {
  return (
    <Tabs<RadarMode> value={radarMode} onValueChange={handleModeSwitch}>
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-border rounded-2xl p-2">
        <TabsList aria-label="雷达模式" className="flex-wrap gap-1.5">
          {MODE_TABS.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} className="px-3.5 py-2 rounded-xl flex items-center gap-2">
              <span>{tab.label}</span>
              <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-canvas/60">{tab.desc}</span>
            </TabsTrigger>
          ))}
        </TabsList>

      </div>
    </Tabs>
  );
}
