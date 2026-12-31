import { useState } from 'react';
import type { ReactElement } from 'react';
import { Square, Wand2 } from 'lucide-react';
import { isPolishedNow, polishSkipReason } from '@shared/chapterPolish';
import type { ChapterItem } from '@shared/types';
import type { BatchPolish } from '../../app/useBatchPolish';
import { diffByLine } from '../deAiLab/deAiLabFormat';
import { DiffLines } from '../deAiLab/DiffLines';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';

export interface PolishBarProps {
  readonly polish: BatchPolish;
  readonly chapters: readonly ChapterItem[];
  readonly selectedIds: readonly string[];
}

/** 发布队列上方的一键精修按钮与进度 */
export function PolishBar({ polish, chapters, selectedIds }: PolishBarProps): ReactElement {
  const count = chapters.filter((c) => selectedIds.includes(c.id) && polishSkipReason(c) === null).length;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-success/10 border border-success/35">
      <p className="text-xs text-slate-300 leading-5 min-w-0 flex-1">
        {polish.running
          ? `${polish.stopping ? '修完手上这几章就停' : '正在精修，可以去别的页面，不影响'}：${polish.done} / ${polish.total} 章`
          : '发布前一键精修：核对前文有没有矛盾、去 AI 味、改错字病句，再按番茄作家课堂的教程润色。只改有问题的段落，原文留底可换回；已发布的章不动。'}
      </p>
      {polish.running ? (
        <Button variant="secondary" size="lg" className="font-bold text-slate-100" onClick={polish.stop} disabled={polish.stopping}>
          <Square className="w-3.5 h-3.5" />
          {polish.stopping ? '正在停止…' : '停止'}
        </Button>
      ) : (
        <Button variant="tinted" tone="success" size="lg" className="font-bold" onClick={() => void polish.start(selectedIds)} disabled={count === 0}>
          <Wand2 className="w-4 h-4" />
          一键精修已选（{count} 章）
        </Button>
      )}
    </div>
  );
}

/** 某一章的精修状态：进行中、结果、看改动、换版本 */
export function PolishRowInfo({ polish, chapter }: { readonly polish: BatchPolish; readonly chapter: ChapterItem }): ReactElement | null {
  const [open, setOpen] = useState<boolean>(false);
  const other = chapter.otherVersion;
  const note = polish.notes[chapter.id] ?? (isPolishedNow(chapter) ? '已精修' : other?.polishedAt && chapter.publishStatus !== 'published' ? '精修后正文又改过' : '');
  if (polish.busyIds.includes(chapter.id)) {
    return (
      <p className="w-full inline-flex items-center gap-1.5 text-[11px] text-success">
        <Spinner className="w-3 h-3" />
        正在精修这一章…
      </p>
    );
  }
  if (!note && !other) return null;
  const onPolished = Boolean(other?.polishedAt);
  const diff = other && open ? diffByLine(onPolished ? other.content : chapter.content, onPolished ? chapter.content : other.content) : null;
  return (
    <div className="w-full space-y-2 text-[11px]">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-success">{note}</span>
        {other && (
          <Button variant="link" size="xs" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="text-accent-ink hover:underline">
            {open ? '收起改动' : '看改动'}
          </Button>
        )}
        {other && chapter.publishStatus !== 'published' && (
          <Button variant="link" size="xs" onClick={() => void polish.swap(chapter.id)} className="text-slate-300 hover:underline">
            {onPolished ? '换回原文' : '换回精修版'}
          </Button>
        )}
      </div>
      {open && other && (diff ? <DiffLines diff={diff} /> : <p className="text-slate-400">精修后又增删过段落，没法逐段对照了。</p>)}
    </div>
  );
}
