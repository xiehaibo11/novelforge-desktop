import type { ReactElement } from 'react';
import { Repeat } from 'lucide-react';
import type { OverusedPhrase } from '@shared/bookRepetition';
import { Badge } from '../ui/Badge';

export interface DeAiOverusedStripProps {
  readonly phrases: readonly OverusedPhrase[];
  readonly editorText: string;
}

/** 本书反复用的说法：当前正文里出现的高亮，去 AI 味时会自动换掉 */
export function DeAiOverusedStrip({ phrases, editorText }: DeAiOverusedStripProps): ReactElement {
  const hitCount = phrases.filter((p) => editorText.includes(p.phrase)).length;
  return (
    <div className="bg-surface border border-border rounded-2xl p-3.5 space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Repeat className="w-4 h-4 text-accent-ink" />
        <span className="font-semibold text-slate-100">本书用滥的说法</span>
        <span className="text-slate-400">
          当前正文用了 {hitCount} 个（已高亮）。
          点「一键去除 AI 味」会自动换掉。
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {phrases.map(({ phrase, chapterCount }) => {
          const hit = editorText.includes(phrase);
          return (
            <Badge
              key={phrase}
              tone={hit ? 'warning' : 'neutral'}
              size="sm"
              className={hit ? 'font-normal' : 'font-normal bg-panel text-slate-400'}
            >
              {phrase} · {chapterCount} 章
            </Badge>
          );
        })}
      </div>
    </div>
  );
}
