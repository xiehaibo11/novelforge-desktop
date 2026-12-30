import type { ReactElement } from 'react';
import { Repeat } from 'lucide-react';
import type { OverusedPhrase } from '@shared/bookRepetition';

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
        <Repeat className="w-4 h-4 text-accent" />
        <span className="font-semibold text-slate-100">本书用滥的说法</span>
        <span className="text-slate-400">
          当前正文用了 {hitCount} 个（已高亮）。
          点「一键去除 AI 味」会自动换掉。
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {phrases.map(({ phrase, chapterCount }) => (
          <span
            key={phrase}
            className={`px-2 py-0.5 rounded-md text-[11px] border ${
              editorText.includes(phrase)
                ? 'bg-amber-500/15 text-amber-200 border-amber-500/40'
                : 'bg-panel text-slate-400 border-border'
            }`}
          >
            {phrase} · {chapterCount} 章
          </span>
        ))}
      </div>
    </div>
  );
}
