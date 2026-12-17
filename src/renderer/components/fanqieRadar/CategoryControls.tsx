import type { ReactElement } from 'react';
import { FANQIE_CATEGORIES } from '@shared/constants';
import type { FanqieCategoryItem } from '@shared/types';
import { Loader2, RefreshCw } from 'lucide-react';
import type { SetState } from './types';

export interface CategoryControlsProps {
  readonly categoryGender: 'male' | 'female';
  readonly categoryId: string;
  readonly pages: number;
  readonly loading: boolean;
  readonly setCategoryGender: SetState<'male' | 'female'>;
  readonly setPages: SetState<number>;
  readonly handleSelectCategory: (catId: string, catChannel: 'male' | 'female') => void;
  readonly handleSingleRefresh: () => void;
  readonly busy: boolean;
  readonly visibleCategoriesForTab: FanqieCategoryItem[];
}

export function CategoryControls({
  categoryGender,
  categoryId,
  pages,
  loading,
  setCategoryGender,
  setPages,
  handleSelectCategory,
  handleSingleRefresh,
  busy,
  visibleCategoriesForTab,
}: CategoryControlsProps): ReactElement {
  return (
    <div className="bg-surface border border-border rounded-2xl p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-panel border border-border">
          {(
            [
              { value: 'male', label: '男频 17 大分类' },
              { value: 'female', label: '女频 14 大分类' },
            ] as const
          ).map((g) => (
            <button
              key={g.value}
              type="button"
              onClick={() => {
                setCategoryGender(g.value);
                const first = FANQIE_CATEGORIES.find((c) => c.channel === g.value);
                if (first) {
                  handleSelectCategory(first.id, first.channel);
                }
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                categoryGender === g.value
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          <button
            type="button"
            onClick={handleSingleRefresh}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            刷新该分类
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {visibleCategoriesForTab.map((cat) => {
          const active = categoryId === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              title={cat.desc}
              onClick={() => handleSelectCategory(cat.id, cat.channel)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                active
                  ? 'bg-cyber/15 text-cyber border-cyber/50 shadow-sm'
                  : 'bg-panel text-slate-300 border-border hover:border-slate-500'
              }`}
            >
              {cat.name}
              <span className="ml-1 text-[10px] font-mono text-slate-500">#{cat.id}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
