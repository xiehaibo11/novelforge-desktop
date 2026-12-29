import type { ReactElement } from 'react';
import { BookOpen, Check } from 'lucide-react';
import type { FusionBlueprint, TitleUniquenessReport } from '@shared/types';
import { bookTitleBody, orderTitleIdeas } from '@shared/bookTitle';
import { TitleUniquenessBadge } from '../TitleUniquenessBadge';

export interface LaunchNovelTitleSectionProps {
  readonly blueprint: FusionBlueprint;
  readonly chosenTitle: string;
  readonly setChosenTitle: (value: string) => void;
  readonly titleReports?: Record<string, TitleUniquenessReport>;
}

export function LaunchNovelTitleSection({ blueprint, chosenTitle, setChosenTitle, titleReports }: LaunchNovelTitleSectionProps): ReactElement {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="launch-novel-title"
          className="text-xs font-semibold text-slate-200 flex items-center gap-1.5"
        >
          <BookOpen className="w-3.5 h-3.5 text-accent" />
          1. 选定新书书名（可点选或直接修改，立项前重新查重）
        </label>
      </div>

      <input
        id="launch-novel-title"
        type="text"
        value={chosenTitle}
        onChange={(e) => setChosenTitle(e.target.value)}
        placeholder="输入最终书名…"
        className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-sm font-semibold text-slate-100 focus:outline-none focus:border-accent/70"
      />

      {blueprint.recommendedTitles.length > 0 && (
        <div className="grid grid-cols-1 gap-1.5 max-h-40 overflow-y-auto pr-1">
          {orderTitleIdeas(blueprint.recommendedTitles, (t) => titleReports?.[t.title.trim()] ?? t.uniqueness).map((idea) => {
            const selected = chosenTitle.trim() === idea.title.trim();
            return (
              <button
                key={idea.id}
                type="button"
                onClick={() => setChosenTitle(idea.title)}
                className={`w-full text-left px-3 py-2 rounded-xl border transition-all flex flex-wrap items-center justify-between gap-2 ${
                  selected
                    ? 'bg-accent/15 border-accent/60'
                    : 'bg-panel/60 border-border hover:border-slate-500'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      selected
                        ? 'bg-accent border-accent text-white'
                        : 'border-slate-500 bg-surface'
                    }`}
                  >
                    {selected && <Check className="w-2.5 h-2.5" />}
                  </span>
                  <span className="text-xs font-semibold text-slate-100 truncate">
                    {idea.title}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <TitleUniquenessBadge
                    report={titleReports?.[idea.title.trim()] ?? idea.uniqueness}
                  />
                  <span className="text-[11px] font-mono text-accent font-semibold">
                    {Array.from(bookTitleBody(idea.title)).length} 字
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
