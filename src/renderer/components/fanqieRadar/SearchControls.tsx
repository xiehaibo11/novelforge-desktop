import type { KeyboardEvent, ReactElement } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { SEARCH_QUICK_KEYWORDS } from './constants';
import type { SetState } from './types';

export interface SearchControlsProps {
  readonly searchQuery: string;
  readonly loading: boolean;
  readonly setSearchQuery: SetState<string>;
  readonly handleSearchSubmit: (targetQuery?: string) => void;
  readonly handleSearchKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  readonly busy: boolean;
}

export function SearchControls({
  searchQuery,
  loading,
  setSearchQuery,
  handleSearchSubmit,
  handleSearchKeyDown,
  busy,
}: SearchControlsProps): ReactElement {
  return (
    <div className="bg-surface border border-border rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-cyber absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="输入任意题材、人设或关键词，直接调用番茄公开搜书 API…"
            className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-panel border border-border text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="清空搜索词"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => handleSearchSubmit()}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/20 transition-colors disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          公开 API 搜书
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-slate-500">热词直达：</span>
        {SEARCH_QUICK_KEYWORDS.map((kw) => (
          <button
            key={kw}
            type="button"
            onClick={() => handleSearchSubmit(kw)}
            className="px-2.5 py-1 rounded-lg text-xs bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors"
          >
            {kw}
          </button>
        ))}
      </div>
    </div>
  );
}
