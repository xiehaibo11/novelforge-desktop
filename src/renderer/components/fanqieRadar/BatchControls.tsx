import type { ReactElement } from 'react';
import { FANQIE_CATEGORIES, FANQIE_CHANNEL_META, FANQIE_RANK_META } from '@shared/constants';
import type { FanqieChannel, FanqieRankType } from '@shared/types';
import { CheckSquare, Layers, Loader2, Radar, RefreshCw, Square } from 'lucide-react';
import type { SetState } from './types';

export interface BatchControlsProps {
  readonly keyword: string;
  readonly batchChannels: FanqieChannel[];
  readonly batchRankTypes: FanqieRankType[];
  readonly batchCategoryIds: string[];
  readonly batchPagesPerSource: number;
  readonly batchLoading: boolean;
  readonly setKeyword: SetState<string>;
  readonly setBatchCategoryIds: SetState<string[]>;
  readonly setBatchPagesPerSource: SetState<number>;
  readonly toggleBatchChannel: (target: FanqieChannel) => void;
  readonly toggleBatchRank: (target: FanqieRankType) => void;
  readonly toggleBatchCategory: (targetId: string) => void;
  readonly applyBatchPreset: (preset: 'male-all' | 'female-all' | 'core-all' | 'hot-mega' | 'clear') => void;
  readonly plannedBatchApiCount: number;
  readonly handleRunBatchFetch: (forceRefresh: boolean) => Promise<void>;
}

export function BatchControls({
  keyword,
  batchChannels,
  batchRankTypes,
  batchCategoryIds,
  batchPagesPerSource,
  batchLoading,
  setKeyword,
  setBatchCategoryIds,
  setBatchPagesPerSource,
  toggleBatchChannel,
  toggleBatchRank,
  toggleBatchCategory,
  applyBatchPreset,
  plannedBatchApiCount,
  handleRunBatchFetch,
}: BatchControlsProps): ReactElement {
  return (
    <div className="bg-surface border border-border rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/80">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center">
            <Layers className="w-4 h-4 text-accent" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              全公开 API 批量聚合配置器（限频并发 ≤ 2 · 自动去重合并多榜来源）
            </h2>
            <p className="text-xs text-slate-400">
              自由组合公开榜单与 31 个题材分类子榜，一键全量采集热门书目元数据并分析题材/标签趋势。
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyBatchPreset('male-all')}
            className="px-2.5 py-1 rounded-lg text-xs bg-panel hover:bg-canvas text-slate-200 border border-border"
          >
            男频全榜包
          </button>
          <button
            type="button"
            onClick={() => applyBatchPreset('female-all')}
            className="px-2.5 py-1 rounded-lg text-xs bg-panel hover:bg-canvas text-slate-200 border border-border"
          >
            女频全榜包
          </button>
          <button
            type="button"
            onClick={() => applyBatchPreset('core-all')}
            className="px-2.5 py-1 rounded-lg text-xs bg-panel hover:bg-canvas text-slate-200 border border-border"
          >
            全站三频道核心榜
          </button>
          <button
            type="button"
            onClick={() => applyBatchPreset('hot-mega')}
            className="px-2.5 py-1 rounded-lg text-xs bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 font-medium"
          >
            全公开爆款大礼包
          </button>
          <button
            type="button"
            onClick={() => applyBatchPreset('clear')}
            className="px-2.5 py-1 rounded-lg text-xs bg-panel hover:bg-canvas text-slate-400 border border-border"
          >
            清空
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Channels + Rank Types */}
        <div className="lg:col-span-5 space-y-3 p-3.5 rounded-xl bg-panel/60 border border-border">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">1. 选择公开榜单频道</span>
            <div className="flex flex-wrap gap-1.5">
              {FANQIE_CHANNEL_META.map((item) => {
                const checked = batchChannels.includes(item.value);
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => toggleBatchChannel(item.value)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border transition-colors ${
                      checked
                        ? 'bg-accent/15 text-orange-100 border-accent/50'
                        : 'bg-surface text-slate-400 border-border hover:text-slate-200'
                    }`}
                  >
                    {checked ? <CheckSquare className="w-3.5 h-3.5 text-accent" /> : <Square className="w-3.5 h-3.5" />}
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">2. 选择榜单维度（rank_list/v2）</span>
            <div className="flex flex-wrap gap-1.5">
              {FANQIE_RANK_META.map((item) => {
                const checked = batchRankTypes.includes(item.value);
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => toggleBatchRank(item.value)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                      checked
                        ? 'bg-accent/15 text-orange-100 border-accent/50'
                        : 'bg-surface text-slate-400 border-border hover:text-slate-200'
                    }`}
                  >
                    {checked ? <CheckSquare className="w-3 h-3 text-accent" /> : <Square className="w-3 h-3" />}
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Category Sub-rankings */}
        <div className="lg:col-span-7 space-y-2 p-3.5 rounded-xl bg-panel/60 border border-border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">
              3. 附加分类子榜（new_category/book_list/v1 · 已选 {batchCategoryIds.length} 个）
            </span>
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setBatchCategoryIds(FANQIE_CATEGORIES.map((c) => c.id))}
                className="text-cyber hover:underline"
              >
                全选 31 分类
              </button>
              <button
                type="button"
                onClick={() => setBatchCategoryIds([])}
                className="text-slate-400 hover:text-slate-200"
              >
                取消分类
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-[120px] overflow-y-auto pr-1">
            {FANQIE_CATEGORIES.map((cat) => {
              const checked = batchCategoryIds.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleBatchCategory(cat.id)}
                  className={`px-2 py-1 rounded-lg text-[11px] border transition-colors ${
                    checked
                      ? 'bg-cyber/15 text-cyber border-cyber/45 font-medium'
                      : 'bg-surface text-slate-400 border-border hover:text-slate-200'
                  }`}
                >
                  {cat.channel === 'female' ? '女·' : '男·'}
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
          <span>
            本次将调度{' '}
            <strong className="font-mono tabular-nums text-accent">{plannedBatchApiCount}</strong>{' '}
            个公开接口
          </span>
          <div className="inline-flex items-center gap-1.5">
            <span>每源深度</span>
            {[1, 2].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setBatchPagesPerSource(p)}
                className={`px-2 py-0.5 rounded font-mono tabular-nums border ${
                  batchPagesPerSource === p
                    ? 'bg-cyber/15 text-cyber border-cyber/40'
                    : 'bg-panel text-slate-400 border-border'
                }`}
              >
                {p * 30}本
              </button>
            ))}
          </div>
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="可选：聚合后按关键词筛选…"
            className="px-3 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70 w-[200px]"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRunBatchFetch(false)}
            disabled={batchLoading || plannedBatchApiCount === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/25 transition-colors disabled:opacity-50"
          >
            {batchLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Radar className="w-4 h-4" />
            )}
            {batchLoading ? '正在合规限频聚合抓取…' : '一键抓取全部已选 API'}
          </button>
          <button
            type="button"
            onClick={() => void handleRunBatchFetch(true)}
            disabled={batchLoading || plannedBatchApiCount === 0}
            title="跳过 3 分钟缓存强制重新请求所有已选接口"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            强制刷新
          </button>
        </div>
      </div>
    </div>
  );
}
