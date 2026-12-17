import type { KeyboardEvent, ReactElement } from 'react';
import { FANQIE_CHANNEL_META, FANQIE_RANK_META } from '@shared/constants';
import type { FanqieChannel, FanqieRankType } from '@shared/types';
import { Loader2, RefreshCw, Search, X } from 'lucide-react';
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
        <div className="inline-flex items-center p-1 rounded-xl bg-panel border border-border">
          {FANQIE_CHANNEL_META.map((item) => {
            const active = channel === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => handleChannelChange(item.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  active ? 'bg-accent text-white shadow-sm' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* 6 Rank types */}
        <div className="flex flex-wrap items-center gap-1.5">
          {FANQIE_RANK_META.map((item) => {
            const active = rankType === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => handleRankTypeChange(item.value)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-accent/15 text-orange-200 border-accent/50'
                    : 'bg-panel text-slate-400 border-border hover:text-slate-200 hover:border-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {/* Local filter */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="按书名、作者、题材、标签实时过滤当前榜单…"
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-panel border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70"
          />
          {keyword && (
            <button
              type="button"
              onClick={() => setKeyword('')}
              aria-label="清空过滤词"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Depth selector */}
        <div className="inline-flex items-center gap-1.5 text-xs text-slate-400">
          <span>抓取深度</span>
          <div className="inline-flex items-center p-1 rounded-xl bg-panel border border-border">
            {[1, 2, 3].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPages(p)}
                className={`px-2.5 py-1 rounded-lg font-mono tabular-nums text-xs font-medium ${
                  pages === p ? 'bg-surface text-cyber' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {p * 30}本
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleSingleRefresh}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/20 transition-colors disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          抓取当前榜单
        </button>
      </div>
    </div>
  );
}
