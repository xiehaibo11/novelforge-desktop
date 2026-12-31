import type { ReactElement } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { FactDoubt } from '@shared/types';
import { Button } from '../ui/Button';

interface FactDoubtsNoteProps {
  readonly doubts: readonly FactDoubt[];
  readonly onDismiss: () => void;
}

/** 前后对不上、AI 不敢替作者改的句子 */
export function FactDoubtsNote({ doubts, onDismiss }: FactDoubtsNoteProps): ReactElement {
  return (
    <div className="p-2.5 rounded-xl bg-warning/10 border border-warning/30 text-xs text-warning shrink-0 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-semibold">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          有 {doubts.length} 处前后可能对不上，AI 没敢改，请你看一眼。改掉那句话并保存，提醒就会消失
        </span>
        <Button variant="link" onClick={onDismiss} className="text-warning underline shrink-0 hover:text-slate-100">
          都没问题，不再提醒
        </Button>
      </div>
      <ul className="max-h-28 overflow-y-auto space-y-1">
        {doubts.map((d) => (
          <li key={`${d.quote}|${d.why}`}>
            <span className="text-slate-200">{d.why}</span>
            <span className="text-slate-400">　原句：{d.quote.length > 60 ? `${d.quote.slice(0, 60)}…` : d.quote}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
