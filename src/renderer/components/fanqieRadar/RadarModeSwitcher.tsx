import type { ReactElement } from 'react';
import { Cpu, Zap } from 'lucide-react';
import type { RadarMode, SetState } from './types';

export interface RadarModeSwitcherProps {
  readonly radarMode: RadarMode;
  readonly useLlmDeconstruct: boolean;
  readonly setUseLlmDeconstruct: SetState<boolean>;
  readonly handleModeSwitch: (nextMode: RadarMode) => void;
  readonly hasLlmConfigured: boolean;
}

export function RadarModeSwitcher({
  radarMode,
  useLlmDeconstruct,
  setUseLlmDeconstruct,
  handleModeSwitch,
  hasLlmConfigured,
}: RadarModeSwitcherProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-border rounded-2xl p-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'ranking', label: '官方全榜单', desc: '3频道 × 6榜' },
            { id: 'category', label: '31大分类子榜', desc: '按题材深挖' },
            { id: 'search', label: '公开搜书 API', desc: '全库关键词检索' },
            { id: 'batch', label: '一键全公开 API 批量聚合', desc: '多榜去重+趋势统计' },
          ] as const
        ).map((tab) => {
          const active = radarMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleModeSwitch(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border flex items-center gap-2 ${
                active
                  ? 'bg-accent/15 text-orange-100 border-accent/50 shadow-sm'
                  : 'bg-transparent text-slate-400 border-transparent hover:bg-panel hover:text-slate-100'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] font-normal px-1.5 py-0.5 rounded ${
                  active ? 'bg-accent/25 text-orange-200' : 'bg-panel text-slate-500'
                }`}
              >
                {tab.desc}
              </span>
            </button>
          );
        })}
      </div>

      {/* Deconstruct engine mini toggle */}
      <div
        className="inline-flex items-center p-1 rounded-xl bg-panel border border-border"
        title={useLlmDeconstruct && !hasLlmConfigured ? '未配置 API Key 时自动回退本地拆书' : '选择拆书分析引擎'}
      >
        <button
          type="button"
          onClick={() => setUseLlmDeconstruct(false)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
            !useLlmDeconstruct ? 'bg-surface text-slate-100' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Zap className="w-3 h-3 text-accent" />
          本地拆书
        </button>
        <button
          type="button"
          onClick={() => setUseLlmDeconstruct(true)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
            useLlmDeconstruct ? 'bg-surface text-cyber' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Cpu className="w-3 h-3" />
          LLM
        </button>
      </div>
    </div>
  );
}
