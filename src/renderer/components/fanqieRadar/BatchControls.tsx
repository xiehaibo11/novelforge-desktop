import type { ReactElement } from 'react';
import { FANQIE_CATEGORIES, FANQIE_CHANNEL_META, FANQIE_RANK_META } from '@shared/constants';
import type { FanqieChannel, FanqieRankType } from '@shared/types';
import { CheckSquare, Layers, Radar, RefreshCw, Square } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Spinner } from '../ui/Spinner';
import { ToggleChip } from '../ui/ToggleChip';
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

const PRESETS: readonly { readonly id: 'male-all' | 'female-all' | 'core-all' | 'hot-mega' | 'clear'; readonly label: string }[] = [
  { id: 'male-all', label: '男频全榜包' },
  { id: 'female-all', label: '女频全榜包' },
  { id: 'core-all', label: '全站三频道核心榜' },
];

const DEPTH_OPTIONS = [1, 2].map((p) => ({ value: String(p), label: `${p * 30}本` }));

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
          {PRESETS.map((preset) => (
            <Button key={preset.id} variant="secondary" size="xs" onClick={() => applyBatchPreset(preset.id)}>
              {preset.label}
            </Button>
          ))}
          <Button variant="tinted" tone="cyber" size="xs" onClick={() => applyBatchPreset('hot-mega')}>
            全公开爆款大礼包
          </Button>
          <Button variant="secondary" size="xs" onClick={() => applyBatchPreset('clear')}>
            清空
          </Button>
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
                  <ToggleChip
                    key={item.value}
                    size="sm"
                    tone="accent"
                    selected={checked}
                    onClick={() => toggleBatchChannel(item.value)}
                  >
                    {checked ? <CheckSquare className="w-3.5 h-3.5 text-accent" /> : <Square className="w-3.5 h-3.5" />}
                    {item.label}
                  </ToggleChip>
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
                  <ToggleChip
                    key={item.value}
                    size="xs"
                    tone="accent"
                    selected={checked}
                    onClick={() => toggleBatchRank(item.value)}
                  >
                    {checked ? <CheckSquare className="w-3 h-3 text-accent" /> : <Square className="w-3 h-3" />}
                    {item.label}
                  </ToggleChip>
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
              <Button variant="link" size="xs" className="text-cyber hover:underline" onClick={() => setBatchCategoryIds(FANQIE_CATEGORIES.map((c) => c.id))}>
                全选 31 分类
              </Button>
              <Button variant="link" size="xs" onClick={() => setBatchCategoryIds([])}>
                取消分类
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-[120px] overflow-y-auto pr-1">
            {FANQIE_CATEGORIES.map((cat) => (
              <ToggleChip
                key={cat.id}
                size="xs"
                tone="cyber"
                selected={batchCategoryIds.includes(cat.id)}
                onClick={() => toggleBatchCategory(cat.id)}
              >
                {cat.channel === 'female' ? '女·' : '男·'}
                {cat.name}
              </ToggleChip>
            ))}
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
            <SegmentedControl<string>
              aria-label="每源深度"
              variant="soft"
              tone="cyber"
              size="xs"
              value={String(batchPagesPerSource)}
              onValueChange={(next) => setBatchPagesPerSource(Number(next))}
              options={DEPTH_OPTIONS}
            />
          </div>
          <Input
            size="sm"
            aria-label="聚合后按关键词筛选"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="可选：聚合后按关键词筛选…"
            className="w-[200px] rounded-lg"
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="md"
            onClick={() => void handleRunBatchFetch(false)}
            disabled={batchLoading || plannedBatchApiCount === 0}
            className="px-4 py-2 shadow-sm shadow-accent/25"
          >
            {batchLoading ? <Spinner className="w-4 h-4" /> : <Radar className="w-4 h-4" />}
            {batchLoading ? '正在合规限频聚合抓取…' : '一键抓取全部已选 API'}
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={() => void handleRunBatchFetch(true)}
            disabled={batchLoading || plannedBatchApiCount === 0}
            title="跳过 3 分钟缓存强制重新请求所有已选接口"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            强制刷新
          </Button>
        </div>
      </div>
    </div>
  );
}
