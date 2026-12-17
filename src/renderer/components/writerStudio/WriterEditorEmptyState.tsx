import type { ReactElement } from 'react';
import { AlertTriangle, FileText, GitMerge, Loader2, Plus, Trash2 } from 'lucide-react';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterEditorEmptyStateProps = Pick<WriterStudioAll, 'characters' | 'foreshadows' | 'fusionHistory' | 'onLaunchFromBlueprint' | 'onResetProjectMemory' | 'setShowLaunchModal' | 'savingChapter' | 'resettingMemory' | 'hasResidualMemory' | 'handleAddChapter' | 'handleImportFromBlueprint' | 'handleTriggerResetMemory'>;

export function WriterEditorEmptyState({ characters, foreshadows, fusionHistory, onLaunchFromBlueprint, onResetProjectMemory, setShowLaunchModal, savingChapter, resettingMemory, hasResidualMemory, handleAddChapter, handleImportFromBlueprint, handleTriggerResetMemory }: WriterEditorEmptyStateProps): ReactElement {
  return (
    <div className="flex-1 flex flex-col items-center justify-center py-16 px-4 text-slate-400 gap-4">
      <FileText className="w-9 h-9 text-slate-500" />
      <p className="text-sm text-center">当前目录暂无章节，可新建第 1 章或从融书蓝图导入</p>
      {onResetProjectMemory && hasResidualMemory && (
        <div className="max-w-lg w-full p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5 flex-1 min-w-[200px]">
            <div className="font-semibold text-amber-200 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              章节已清空，但旧角色（{characters.length}）/ 伏笔（{foreshadows.length}）/ 旧设定与账本仍在
            </div>
            <p className="text-[11px] text-slate-400">
              删除章节不会自动删掉旧书角色卡、伏笔与记忆账本；如需彻底归零重新开书，点击右侧一键全清。
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleTriggerResetMemory(true)}
            disabled={resettingMemory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500 hover:bg-rose-600 text-white shrink-0 transition-colors disabled:opacity-50"
          >
            {resettingMemory ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            一键彻底清空本书记忆
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => void handleAddChapter()}
          disabled={savingChapter}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm transition-colors disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          新建第 1 章
        </button>
        {fusionHistory.length > 0 && (
          <button
            type="button"
            onClick={() =>
              onLaunchFromBlueprint ? setShowLaunchModal(true) : void handleImportFromBlueprint()
            }
            disabled={savingChapter}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
          >
            <GitMerge className="w-3.5 h-3.5" />
            从融书蓝图导入全套章节
          </button>
        )}
      </div>
    </div>
  );
}
