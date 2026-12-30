import { useState } from 'react';
import type { ReactElement } from 'react';
import { Loader2, Square, Wand2 } from 'lucide-react';
import { isPolishedNow, polishSkipReason } from '@shared/chapterPolish';
import type { ChapterItem } from '@shared/types';
import type { BatchPolish } from '../../app/useBatchPolish';
import { diffByLine } from '../deAiLab/deAiLabFormat';
import { DiffLines } from '../deAiLab/DiffLines';

export interface PolishBarProps {
  readonly polish: BatchPolish;
  readonly chapters: readonly ChapterItem[];
  readonly selectedIds: readonly string[];
}

/** 发布队列上方的一键精修按钮与进度 */
export function PolishBar({ polish, chapters, selectedIds }: PolishBarProps): ReactElement {
  const count = chapters.filter((c) => selectedIds.includes(c.id) && polishSkipReason(c) === null).length;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/35">
      <p className="text-xs text-slate-300 leading-5 min-w-0 flex-1">
        {polish.running
          ? `${polish.stopping ? '修完手上这几章就停' : '正在精修，可以去别的页面，不影响'}：${polish.done} / ${polish.total} 章`
          : '发布前一键精修：核对前文有没有矛盾、去 AI 味、改错字病句，再按番茄作家课堂的教程润色。只改有问题的段落，原文留底可换回；已发布的章不动。'}
      </p>
      {polish.running ? (
        <button
          type="button"
          onClick={polish.stop}
          disabled={polish.stopping}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-panel hover:bg-canvas text-slate-100 border border-border disabled:opacity-50"
        >
          <Square className="w-3.5 h-3.5" />
          {polish.stopping ? '正在停止…' : '停止'}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void polish.start(selectedIds)}
          disabled={count === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-200 border border-emerald-500/45 disabled:opacity-45"
        >
          <Wand2 className="w-4 h-4" />
          一键精修已选（{count} 章）
        </button>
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
      <p className="w-full inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
        <Loader2 className="w-3 h-3 animate-spin" />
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
        <span className="text-emerald-300">{note}</span>
        {other && (
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="text-accent hover:underline">
            {open ? '收起改动' : '看改动'}
          </button>
        )}
        {other && chapter.publishStatus !== 'published' && (
          <button type="button" onClick={() => void polish.swap(chapter.id)} className="text-slate-300 hover:underline">
            {onPolished ? '换回原文' : '换回精修版'}
          </button>
        )}
      </div>
      {open && other && (diff ? <DiffLines diff={diff} /> : <p className="text-slate-400">精修后又增删过段落，没法逐段对照了。</p>)}
    </div>
  );
}
