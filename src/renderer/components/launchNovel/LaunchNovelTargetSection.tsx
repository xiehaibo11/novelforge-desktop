import type { ReactElement } from 'react';
import { Zap } from 'lucide-react';
import { cn, FOCUS_RING } from '../ui/cn';
import { TARGET_WORD_PRESETS } from './constants';

export interface LaunchNovelTargetSectionProps {
  readonly targetChapterWords: number;
  readonly setTargetChapterWords: (value: number) => void;
}

export function LaunchNovelTargetSection({ targetChapterWords, setTargetChapterWords }: LaunchNovelTargetSectionProps): ReactElement {
  return (
    <div className="space-y-2.5">
      <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
        <Zap className="w-3.5 h-3.5 text-accent-ink" />
        3. 单章目标字数（四幕接力成章标线）
      </span>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {TARGET_WORD_PRESETS.map((preset) => {
          const active = targetChapterWords === preset.value;
          return (
            <button
              key={preset.value}
              type="button"
              aria-pressed={active}
              onClick={() => setTargetChapterWords(preset.value)}
              className={cn(
                'p-2.5 rounded-xl border text-left transition-all',
                active ? 'bg-accent/15 border-accent/60 shadow-sm' : 'bg-panel/60 border-border hover:border-slate-500',
                FOCUS_RING,
              )}
            >
              <div className={cn('text-xs font-bold font-mono tabular-nums', active ? 'text-accent-ink' : 'text-slate-100')}>
                {preset.label}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">{preset.hint}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
