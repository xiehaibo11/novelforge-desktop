import type { ReactElement } from 'react';
import { FANQIE_CATEGORIES } from '@shared/constants';
import type { FanqieCategoryItem } from '@shared/types';
import { RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';
import { SegmentedControl, type SegmentedOption } from '../ui/SegmentedControl';
import { Spinner } from '../ui/Spinner';
import { ToggleChip } from '../ui/ToggleChip';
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

const GENDER_OPTIONS: readonly SegmentedOption<'male' | 'female'>[] = [
  { value: 'male', label: '男频 17 大分类' },
  { value: 'female', label: '女频 14 大分类' },
];

const DEPTH_OPTIONS = [1, 2, 3].map((p) => ({ value: String(p), label: `${p * 30}本` }));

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
        <SegmentedControl<'male' | 'female'>
          aria-label="分类性别"
          variant="solid"
          tone="accent"
          size="sm"
          value={categoryGender}
          onValueChange={(next) => {
            setCategoryGender(next);
            const first = FANQIE_CATEGORIES.find((c) => c.channel === next);
            if (first) {
              handleSelectCategory(first.id, first.channel);
            }
          }}
          options={GENDER_OPTIONS}
        />

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl<string>
            aria-label="抓取深度"
            variant="soft"
            tone="cyber"
            size="sm"
            value={String(pages)}
            onValueChange={(next) => setPages(Number(next))}
            options={DEPTH_OPTIONS}
          />

          <Button variant="primary" size="md" onClick={handleSingleRefresh} disabled={busy}>
            {loading ? <Spinner /> : <RefreshCw className="w-3.5 h-3.5" />}
            刷新该分类
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {visibleCategoriesForTab.map((cat) => (
          <ToggleChip
            key={cat.id}
            size="md"
            tone="cyber"
            title={cat.desc}
            selected={categoryId === cat.id}
            onClick={() => handleSelectCategory(cat.id, cat.channel)}
          >
            {cat.name}
            <span className="text-[10px] font-mono text-slate-500">#{cat.id}</span>
          </ToggleChip>
        ))}
      </div>
    </div>
  );
}
