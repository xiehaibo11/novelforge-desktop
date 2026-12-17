import type { ReactElement } from 'react';
import { FilePlus2, FolderSync, Layers } from 'lucide-react';

export interface LaunchNovelModeSectionProps {
  readonly mode: 'new-project' | 'apply-current';
  readonly setMode: (value: 'new-project' | 'apply-current') => void;
  readonly chapterMergeMode: 'replace' | 'append';
  readonly setChapterMergeMode: (value: 'replace' | 'append') => void;
  readonly currentProjectTitle: string;
}

export function LaunchNovelModeSection({ mode, setMode, chapterMergeMode, setChapterMergeMode, currentProjectTitle }: LaunchNovelModeSectionProps): ReactElement {
  return (
    <div className="space-y-2.5">
      <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
        <Layers className="w-3.5 h-3.5 text-cyber" />
        2. 选择开书方式
      </span>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setMode('new-project')}
          className={`p-3.5 rounded-xl border text-left transition-all space-y-1.5 ${
            mode === 'new-project'
              ? 'bg-accent/12 border-accent/65 shadow-sm'
              : 'bg-panel/60 border-border hover:border-slate-500'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <FilePlus2 className="w-4 h-4 text-accent" />
              新建独立新书开写
            </span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
              推荐
            </span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            创建全新独立书库工程并自动切换，不会覆盖原有书籍的正文与设定。
          </p>
        </button>

        <button
          type="button"
          onClick={() => setMode('apply-current')}
          className={`p-3.5 rounded-xl border text-left transition-all space-y-1.5 ${
            mode === 'apply-current'
              ? 'bg-cyber/12 border-cyber/65 shadow-sm'
              : 'bg-panel/60 border-border hover:border-slate-500'
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
            <FolderSync className="w-4 h-4 text-cyber" />
            覆盖当前书（自动清空旧记忆）
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            把当前这本「{currentProjectTitle}」改成上面选中的书名，默认彻底清除旧正文、旧角色、旧伏笔与旧账本，绝不串书。
          </p>
        </button>
      </div>

      {mode === 'apply-current' && (
        <div className="flex flex-wrap items-center gap-2 pt-1 pl-1 text-xs">
          <span className="text-slate-400">旧记忆处理方式：</span>
          <button
            type="button"
            onClick={() => setChapterMergeMode('replace')}
            className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${
              chapterMergeMode === 'replace'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/45'
                : 'bg-panel text-slate-400 border-border'
            }`}
          >
            清空旧书全部记忆并覆盖写入（推荐 · 零串书）
          </button>
          <button
            type="button"
            onClick={() => setChapterMergeMode('append')}
            className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${
              chapterMergeMode === 'append'
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/45'
                : 'bg-panel text-slate-400 border-border'
            }`}
          >
            仅追加到旧章之后（保留旧书记忆，易混合）
          </button>
        </div>
      )}
    </div>
  );
}
