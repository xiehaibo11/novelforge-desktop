import { ArrowRight, CheckCircle2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { QUICK_NOTE_CHIPS } from './drawerHelpers';
import type { ReactElement } from 'react';
import type { FanqieBookDirectoryResponse, FanqieChapterMeta } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { Textarea } from '../ui/Textarea';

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
          <span className="text-xs font-semibold text-slate-100">边读边记 · 个人拆书笔记</span>
          {readerNotes.trim().length > 0 && (
            <Button variant="link" size="xs" onClick={() => handleUpdateReaderNotes('')} title="清空本书笔记" className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-danger">
              <Trash2 className="w-3 h-3" />
              清空
            </Button>
          )}
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          自动按书本地保存，仅记录你的结构心得与爽点笔记，点下方按钮即可与全书 {directory?.totalChapters ?? 0} 章目录一并送入深度拆书。
        </p>
      </div>

      <div className="flex flex-wrap gap-1">
        {activeChapter && (
          <Button
            variant="tinted"
            tone="cyber"
            size="xs"
            onClick={() => handleAppendNoteSnippet(`- #${activeChapter.order} ${activeChapter.title}：`)}
            className="px-2 py-1 rounded-md text-[10px] font-semibold"
          >
            <Plus className="w-2.5 h-2.5" />
            插入当前第 {activeChapter.order} 章
          </Button>
        )}
        {QUICK_NOTE_CHIPS.map((chip) => (
          <Button key={chip.label} variant="secondary" size="xs" onClick={() => handleAppendNoteSnippet(chip.snippet)} className="px-2 py-1 rounded-md text-[10px] font-medium text-slate-300">
            + {chip.label}
          </Button>
        ))}
      </div>

      <Textarea
        size="sm"
        aria-label="拆书笔记"
        value={readerNotes}
        onChange={(e) => handleUpdateReaderNotes(e.target.value)}
        placeholder="边读边记本书的开篇钩子、金手指升级机制、中后期副本节奏、角色反差与可借鉴的爽点结构……"
        className="flex-1 min-h-[200px] p-2.5 rounded-xl bg-surface text-xs resize-none"
      />

      {notesSyncedHint && (
        <Badge tone="success" size="sm" className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px]">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{notesSyncedHint}</span>
        </Badge>
      )}

      <div className="space-y-1.5 shrink-0 pt-1">
        <Button variant="primary" size="md" onClick={() => void handleDeconstructWithDirectory()} disabled={isDeconstructing} className="w-full px-3 py-2 rounded-xl">
          {isDeconstructing ? <Spinner /> : <Sparkles className="w-3.5 h-3.5" />}
          {isDeconstructing ? '正在深度拆书…' : isDeconstructed ? '合并全书目录+笔记更新拆书' : '合并全书目录+笔记深度拆书'}
        </Button>

        {isDeconstructed && (
          <Button
            variant="tinted"
            tone="success"
            size="md"
            onClick={() => {
              handleCloseDrawer();
              onJumpToFusion();
            }}
            className="w-full px-3 py-1.5 rounded-xl"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            已在拆书库 · 去融书台
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}
