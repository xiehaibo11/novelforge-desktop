import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { X, ScanSearch } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { IconButton } from '../ui/IconButton';
import { cn, FOCUS_RING } from '../ui/cn';
import { getRiskMeta } from './deAiLabFormat';
import type { ChapterScanRow } from './deAiLabFormat';

export interface DeAiBookScanPanelProps {
  readonly bookScanList: ChapterScanRow[];
  readonly scanningBook: boolean;
  readonly linkedChapterId: string | null;
  readonly setBookScanList: Dispatch<SetStateAction<ChapterScanRow[] | null>>;
  readonly handleLoadChapter: (chapterId: string) => void;
}

export function DeAiBookScanPanel({
  bookScanList,
  scanningBook,
  linkedChapterId,
  setBookScanList,
  handleLoadChapter,
}: DeAiBookScanPanelProps): ReactElement {
  return (
    <div className="bg-surface border border-cyber/35 rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <ScanSearch className="w-4 h-4 text-cyber-ink" />
          <span className="font-semibold text-slate-100">
            全书 AI 味体检（{scanningBook ? '正在检测，' : ''}已出 {bookScanList.length} 章 · 点任意章节载入精修）
          </span>
        </div>
        <IconButton
          size="sm"
          aria-label="关闭全书体检面板"
          onClick={() => setBookScanList(null)}
          disabled={scanningBook}
        >
          <X className="w-3.5 h-3.5" />
        </IconButton>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[210px] overflow-y-auto pr-1">
        {bookScanList.map((row) => {
          const rm = getRiskMeta(row.report.riskLevel);
          return (
            <button
              key={row.chapterId}
              type="button"
              aria-current={linkedChapterId === row.chapterId}
              onClick={() => handleLoadChapter(row.chapterId)}
              className={cn(
                'p-3 rounded-xl border text-left transition-all hover:border-cyber/60 space-y-1.5',
                linkedChapterId === row.chapterId ? 'bg-cyber/10 border-cyber/50' : 'bg-panel/70 border-border',
                // 列表会滚动，外扩的焦点环会被裁掉，改画在里面
                FOCUS_RING,
                'focus-visible:ring-inset focus-visible:ring-offset-0',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100 truncate">{row.title}</span>
                <Badge tone={rm.tone} size="sm" className="font-mono tabular-nums font-bold">
                  {row.report.overallScore}分
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="truncate">{row.report.topFlags[0] ?? '读着自然，没有明显问题'}</span>
                <span className="font-mono tabular-nums shrink-0">{row.report.charCount}字</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
