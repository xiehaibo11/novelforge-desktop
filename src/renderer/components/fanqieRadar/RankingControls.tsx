import type { KeyboardEvent, ReactElement } from 'react';
import { FANQIE_CHANNEL_META, FANQIE_RANK_META } from '@shared/constants';
import type { FanqieChannel, FanqieRankType } from '@shared/types';
import { RefreshCw, Search, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Input } from '../ui/Input';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Spinner } from '../ui/Spinner';
import { ToggleChip } from '../ui/ToggleChip';
import type { SetState } from './types';

export interface RankingControlsProps {
  readonly channel: FanqieChannel;
  readonly rankType: FanqieRankType;
  readonly pages: number;
  readonly keyword: string;
  readonly loading: boolean;
  readonly setPages: SetState<number>;
  readonly setKeyword: SetState<string>;
  readonly handleChannelChange: (next: FanqieChannel) => void;
  readonly handleRankTypeChange: (next: FanqieRankType) => void;
  readonly handleSingleRefresh: () => void;
  readonly handleSearchKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  readonly busy: boolean;
}

const DEPTH_OPTIONS = [1, 2, 3].map((p) => ({ value: String(p), label: `${p * 30}本` }));

export function RankingControls({
  channel,
  rankType,
  pages,
  keyword,
  loading,
  setPages,
  setKeyword,
  handleChannelChange,
  handleRankTypeChange,
  handleSingleRefresh,
  handleSearchKeyDown,
  busy,
}: RankingControlsProps): ReactElement {
  return (
    <div className="bg-surface border border-border rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {/* 3 Channels */}
        <SegmentedControl<FanqieChannel>
          aria-label="榜单频道"
          variant="solid"
          tone="accent"
          size="sm"
          value={channel}
          onValueChange={handleChannelChange}
          options={FANQIE_CHANNEL_META}
        />

        {/* 6 Rank types */}
        <div className="flex flex-wrap items-center gap-1.5">
          {FANQIE_RANK_META.map((item) => (
            <ToggleChip
              key={item.value}
              size="md"
              tone="accent"
              selected={rankType === item.value}
              onClick={() => handleRankTypeChange(item.value)}
            >
              {item.label}
            </ToggleChip>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {/* Local filter */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            size="sm"
            aria-label="实时过滤当前榜单"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="按书名、作者、题材、标签实时过滤当前榜单…"
            className="pl-9 pr-8 py-2 rounded-xl"
          />
          {keyword && (
            <IconButton
              size="sm"
              aria-label="清空过滤词"
              onClick={() => setKeyword('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2"
            >
              <X className="w-3.5 h-3.5" />
            </IconButton>
          )}
        </div>

        {/* Depth selector */}
        <div className="inline-flex items-center gap-1.5 text-xs text-slate-400">
          <span>抓取深度</span>
          <SegmentedControl<string>
            aria-label="抓取深度"
            variant="soft"
            tone="cyber"
            size="sm"
            value={String(pages)}
            onValueChange={(next) => setPages(Number(next))}
            options={DEPTH_OPTIONS}
          />
        </div>

        <Button variant="primary" size="md" onClick={handleSingleRefresh} disabled={busy} className="shadow-sm shadow-accent/20">
          {loading ? <Spinner /> : <RefreshCw className="w-3.5 h-3.5" />}
          抓取当前榜单
        </Button>
      </div>
    </div>
  );
}
