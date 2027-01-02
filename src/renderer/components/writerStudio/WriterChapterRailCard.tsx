// 章节目录里的一张章节卡（纯展示：点哪里做什么都由目录栏传进来）。
import { memo, type ReactElement } from 'react';
import { Trash2 } from 'lucide-react';
import type { ChapterItem, ChapterStatus } from '@shared/types';
import { Badge } from '../ui/Badge';
import { cn } from '../ui/cn';
import { IconButton } from '../ui/IconButton';
import { Progress } from '../ui/Progress';
import { STATUS_META } from './constants';

export interface WriterChapterRailCardProps {
  readonly chapter: ChapterItem;
  readonly selected: boolean;
  /** 标题、状态、字数：正在编辑的章显示编辑框里还没保存的 */
  readonly title: string;
  readonly status: ChapterStatus;
  readonly words: number;
  readonly targetWords: number;
  readonly deleteDisabled: boolean;
  readonly onOpen: (chapterId: string) => void;
  readonly onDelete: (chapterId: string) => void;
}

export const WriterChapterRailCard = memo(function WriterChapterRailCard({ chapter: ch, selected, title, status, words, targetWords, deleteDisabled, onOpen, onDelete }: WriterChapterRailCardProps): ReactElement {
  const meta = STATUS_META[status];
  const goalReached = words >= Math.round(targetWords * 0.9);
  return (
    <div
      // 目录靠这个属性找到章节卡并滚到眼前（useRailFollow）
      data-chapter-id={ch.id}
      aria-current={selected ? 'true' : undefined}
      onClick={() => onOpen(ch.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(ch.id);
        }
      }}
      className={`h-[112px] flex flex-col justify-between p-2.5 rounded-xl border cursor-pointer transition-colors ${
        selected
          ? 'bg-accent/12 border-accent/60 shadow-sm'
          : 'bg-panel/55 border-border hover:border-slate-500'
      }`}
    >
      <div className="flex items-start justify-between gap-1.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono tabular-nums text-cyber-ink font-semibold shrink-0">
              CH.{String(ch.chapterNo).padStart(2, '0')}
            </span>
            {ch.volumeName && (
              <span className="text-[9px] text-slate-400 truncate">
                {ch.volumeName}
              </span>
            )}
          </div>
          <h3 className="text-xs font-semibold text-slate-100 line-clamp-2 mt-0.5 leading-snug">
            {title}
          </h3>
        </div>
        <IconButton
          size="sm"
          tone="danger"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(ch.id);
          }}
          disabled={deleteDisabled}
          aria-label="删除该章节"
          className="rounded text-slate-500 hover:bg-danger/10 shrink-0"
        >
          <Trash2 className="w-3 h-3" />
        </IconButton>
      </div>

      <div className="flex items-center justify-between gap-1.5 text-[10px]">
        <Badge tone={meta.tone} className="whitespace-nowrap">{meta.label}</Badge>
        <div className="flex items-center gap-1.5 font-mono tabular-nums text-slate-400">
          {typeof ch.aiScore === 'number' && (
            <span className={ch.aiScore >= 65 ? 'text-danger' : ch.aiScore >= 35 ? 'text-warning' : 'text-success'}>
              AI:{ch.aiScore}
            </span>
          )}
          <span className={goalReached ? 'text-success font-semibold' : ''}>
            {words.toLocaleString()}/{targetWords}
          </span>
        </div>
      </div>
      <Progress
        label={`第 ${ch.chapterNo} 章字数进度`}
        value={Math.round((words / targetWords) * 100)}
        tone={goalReached ? 'success' : 'accent'}
        className={cn('h-1 bg-canvas/80', !goalReached && '[&>div]:bg-accent/70')}
      />
    </div>
  );
});
