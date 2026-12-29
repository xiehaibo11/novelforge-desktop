import type { ReactElement } from 'react';
import { BookOpen, Download, GitMerge, Loader2, Maximize2, Minimize2, Trash2 } from 'lucide-react';
import type { WriterStudioAll } from './writerStudioTypes';
import { SigningProgressChip } from './SigningProgressChip';

export type WriterStudioHeaderProps = Pick<WriterStudioAll, 'api' | 'project' | 'onOpenCreatorPortal' | 'chapters' | 'fusionHistory' | 'onLaunchFromBlueprint' | 'onResetProjectMemory' | 'showChapterRail' | 'setShowChapterRail' | 'showBibleRail' | 'setShowBibleRail' | 'setShowLaunchModal' | 'setLaunchModalInitialMode' | 'savingChapter' | 'generatingMode' | 'exportingType' | 'confirmingResetMemory' | 'resettingMemory' | 'hasResidualMemory' | 'totalBookWords' | 'openForeshadowCount' | 'handleImportFromBlueprint' | 'handleExportBook' | 'handleTriggerResetMemory'>;

export function WriterStudioHeader({ api, project, onOpenCreatorPortal, chapters, fusionHistory, onLaunchFromBlueprint, onResetProjectMemory, showChapterRail, setShowChapterRail, showBibleRail, setShowBibleRail, setShowLaunchModal, setLaunchModalInitialMode, savingChapter, generatingMode, exportingType, confirmingResetMemory, resettingMemory, hasResidualMemory, totalBookWords, openForeshadowCount, handleImportFromBlueprint, handleExportBook, handleTriggerResetMemory }: WriterStudioHeaderProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap">
            章节写作与设定工坊
          </h1>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums bg-cyber/15 text-cyber border border-cyber/30 whitespace-nowrap">
            共 {chapters.length} 章 · 全书 {totalBookWords.toLocaleString()} 字
          </span>
          {openForeshadowCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap">
              待回收伏笔 {openForeshadowCount}
            </span>
          )}
          <SigningProgressChip api={api} projectId={project.id} chapters={chapters} totalBookWords={totalBookWords} onOpenCreatorPortal={onOpenCreatorPortal} />
        </div>
        <p className="text-[11px] text-slate-400 mt-0.5 truncate">
          单章默认按 <span className="font-mono text-accent font-semibold">4000 字</span> 四幕接力引擎成稿；自动融合拆书/融书基因、角色圣经与待回收伏笔。
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (showChapterRail || showBibleRail) {
              setShowChapterRail(false);
              setShowBibleRail(false);
            } else {
              setShowChapterRail(true);
              setShowBibleRail(true);
            }
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors"
          title="一键收起/恢复左右两侧栏，进入沉浸宽屏写作模式"
        >
          {showChapterRail || showBibleRail ? (
            <>
              <Maximize2 className="w-3.5 h-3.5 text-cyber" />
              专注写作
            </>
          ) : (
            <>
              <Minimize2 className="w-3.5 h-3.5 text-accent" />
              恢复三栏
            </>
          )}
        </button>
        {fusionHistory.length > 0 && (
          <button
            type="button"
            onClick={() => {
              if (onLaunchFromBlueprint) {
                setLaunchModalInitialMode('apply-current');
                setShowLaunchModal(true);
              } else {
                void handleImportFromBlueprint();
              }
            }}
            disabled={savingChapter}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap bg-accent/15 hover:bg-accent/25 text-accent border border-accent/45 transition-colors disabled:opacity-50"
          >
            <GitMerge className="w-3.5 h-3.5" />
            蓝图立项 ({fusionHistory.length})
          </button>
        )}
        {onResetProjectMemory && (chapters.length > 0 || hasResidualMemory) && (
          <button
            type="button"
            onClick={() => void handleTriggerResetMemory(false)}
            disabled={resettingMemory || generatingMode !== null}
            title="一键彻底清空本书的旧正文、角色卡、伏笔、记忆账本、旧设定与短剧缓存"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors disabled:opacity-45 ${
              confirmingResetMemory
                ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/35'
            }`}
          >
            {resettingMemory ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            {confirmingResetMemory ? '再次点击确认清空' : '清空本书记忆'}
          </button>
        )}
        <button
          type="button"
          onClick={() => void handleExportBook('txt')}
          disabled={exportingType !== null}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
        >
          {exportingType === 'txt' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-cyber" />
          ) : (
            <Download className="w-3.5 h-3.5 text-cyber" />
          )}
          导出 TXT
        </button>
        <button
          type="button"
          onClick={() => void handleExportBook('md')}
          disabled={exportingType !== null}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
        >
          {exportingType === 'md' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
          ) : (
            <BookOpen className="w-3.5 h-3.5 text-accent" />
          )}
          导出全集 MD
        </button>
      </div>
    </div>
  );
}
