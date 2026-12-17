import { ArrowRight, CheckCircle2, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { QUICK_NOTE_CHIPS } from './drawerHelpers';
import type { ReactElement } from 'react';
import type { FanqieBookDirectoryResponse, FanqieChapterMeta } from '@shared/types';

export interface ReaderNotesPanelProps {
  readerNotes: string;
  handleUpdateReaderNotes: (nextText: string) => void;
  handleAppendNoteSnippet: (snippet: string) => void;
  activeChapter: FanqieChapterMeta | null;
  directory: FanqieBookDirectoryResponse | null;
  notesSyncedHint: string | null;
  isDeconstructing: boolean;
  isDeconstructed: boolean;
  handleDeconstructWithDirectory: () => Promise<void>;
  handleCloseDrawer: () => void;
  onJumpToFusion: () => void;
}

/** 阅读器侧栏的「边读边拆笔记」面板 */
export function ReaderNotesPanel({
  readerNotes,
  handleUpdateReaderNotes,
  handleAppendNoteSnippet,
  activeChapter,
  directory,
  notesSyncedHint,
  isDeconstructing,
  isDeconstructed,
  handleDeconstructWithDirectory,
  handleCloseDrawer,
  onJumpToFusion,
}: ReaderNotesPanelProps): ReactElement {
  return (
    <div className="flex-1 min-h-0 flex flex-col p-3 gap-2.5 overflow-y-auto">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-100">
            边读边记 · 个人拆书笔记
          </span>
          {readerNotes.trim().length > 0 && (
            <button
              type="button"
              onClick={() => handleUpdateReaderNotes('')}
              title="清空本书笔记"
              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-400 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              清空
            </button>
          )}
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          自动按书本地保存，仅记录你的结构心得与爽点笔记，点下方按钮即可与全书 {directory?.totalChapters ?? 0} 章目录一并送入深度拆书。
        </p>
      </div>

      <div className="flex flex-wrap gap-1">
        {activeChapter && (
          <button
            type="button"
            onClick={() =>
              handleAppendNoteSnippet(
                `- #${activeChapter.order} ${activeChapter.title}：`,
              )
            }
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/35 transition-colors"
          >
            <Plus className="w-2.5 h-2.5" />
            插入当前第 {activeChapter.order} 章
          </button>
        )}
        {QUICK_NOTE_CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => handleAppendNoteSnippet(chip.snippet)}
            className="px-2 py-1 rounded-md text-[10px] font-medium bg-surface hover:bg-canvas text-slate-300 border border-border transition-colors"
          >
            + {chip.label}
          </button>
        ))}
      </div>

      <textarea
        value={readerNotes}
        onChange={(e) => handleUpdateReaderNotes(e.target.value)}
        placeholder="边读边记本书的开篇钩子、金手指升级机制、中后期副本节奏、角色反差与可借鉴的爽点结构……"
        className="flex-1 min-h-[200px] w-full p-2.5 rounded-xl bg-surface border border-border text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 resize-none focus:outline-none focus:border-accent/60"
      />

      {notesSyncedHint && (
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-[11px] text-emerald-300">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{notesSyncedHint}</span>
        </div>
      )}

      <div className="space-y-1.5 shrink-0 pt-1">
        <button
          type="button"
          onClick={() => void handleDeconstructWithDirectory()}
          disabled={isDeconstructing}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-60"
        >
          {isDeconstructing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          {isDeconstructing
            ? '正在深度拆书…'
            : isDeconstructed
              ? '合并全书目录+笔记更新拆书'
              : '合并全书目录+笔记深度拆书'}
        </button>

        {isDeconstructed && (
          <button
            type="button"
            onClick={() => {
              handleCloseDrawer();
              onJumpToFusion();
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            已在拆书库 · 去融书台
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
