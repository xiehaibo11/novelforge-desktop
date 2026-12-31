import type { KeyboardEvent, ReactElement } from 'react';
import { Search, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Input } from '../ui/Input';
import { Spinner } from '../ui/Spinner';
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
          <Input
            size="md"
            aria-label="公开搜书关键词"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="输入任意题材、人设或关键词，直接调用番茄公开搜书 API…"
            className="pl-9 pr-8 py-2.5 rounded-xl"
          />
          {searchQuery && (
            <IconButton
              size="sm"
              aria-label="清空搜索词"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2"
            >
              <X className="w-3.5 h-3.5" />
            </IconButton>
          )}
        </div>

        <Button variant="primary" size="lg" onClick={() => handleSearchSubmit()} disabled={busy} className="shadow-sm shadow-accent/20 px-5 py-2.5 rounded-xl text-xs">
          {loading ? <Spinner className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          公开 API 搜书
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-slate-500">热词直达：</span>
        {SEARCH_QUICK_KEYWORDS.map((kw) => (
          <Button key={kw} variant="secondary" size="xs" onClick={() => handleSearchSubmit(kw)} className="text-xs px-2.5 py-1">
            {kw}
          </Button>
        ))}
      </div>
    </div>
  );
}
