import type { ReactElement } from 'react';
import { AlertTriangle, FileText, GitMerge, Plus, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { SOLID_DANGER } from './constants';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterEditorEmptyStateProps = Pick<WriterStudioAll, 'characters' | 'foreshadows' | 'fusionHistory' | 'onLaunchFromBlueprint' | 'onResetProjectMemory' | 'setShowLaunchModal' | 'savingChapter' | 'resettingMemory' | 'hasResidualMemory' | 'handleAddChapter' | 'handleImportFromBlueprint' | 'handleTriggerResetMemory'>;

export function WriterEditorEmptyState({ characters, foreshadows, fusionHistory, onLaunchFromBlueprint, onResetProjectMemory, setShowLaunchModal, savingChapter, resettingMemory, hasResidualMemory, handleAddChapter, handleImportFromBlueprint, handleTriggerResetMemory }: WriterEditorEmptyStateProps): ReactElement {
  return (
    <div className="flex-1 flex flex-col items-center justify-center py-16 px-4 text-slate-400 gap-4">
      <FileText className="w-9 h-9 text-slate-500" />
      <p className="text-sm text-center">当前目录暂无章节，可新建第 1 章或从融书蓝图导入</p>
      {onResetProjectMemory && hasResidualMemory && (
        <div className="max-w-lg w-full p-3.5 rounded-xl bg-warning/10 border border-warning/35 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5 flex-1 min-w-[200px]">
            <div className="font-semibold text-warning flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              章节已清空，但旧角色（{characters.length}）/ 伏笔（{foreshadows.length}）/ 旧设定与账本仍在
            </div>
            <p className="text-[11px] text-slate-400">
              删除章节不会自动删掉旧书角色卡、伏笔与记忆账本；如需彻底归零重新开书，点击右侧一键全清。
            </p>
          </div>
          <Button
            variant="primary"
            onClick={() => void handleTriggerResetMemory(true)}
            disabled={resettingMemory}
            className={`shrink-0 ${SOLID_DANGER}`}
          >
            {resettingMemory ? <Spinner /> : <Trash2 className="w-3.5 h-3.5" />}
            一键彻底清空本书记忆
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="primary" size="md" onClick={() => void handleAddChapter()} disabled={savingChapter} className="px-4 shadow-sm">
          <Plus className="w-3.5 h-3.5" />
          新建第 1 章
        </Button>
        {fusionHistory.length > 0 && (
          <Button
            variant="tinted"
            size="md"
            onClick={() =>
              onLaunchFromBlueprint ? setShowLaunchModal(true) : void handleImportFromBlueprint()
            }
            disabled={savingChapter}
            className="px-4"
          >
            <GitMerge className="w-3.5 h-3.5" />
            从融书蓝图导入全套章节
          </Button>
        )}
      </div>
    </div>
  );
}
