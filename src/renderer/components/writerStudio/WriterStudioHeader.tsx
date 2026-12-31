import type { ReactElement } from 'react';
import { BookOpen, Download, GitMerge, Maximize2, Minimize2, Trash2 } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import type { WriterStudioAll } from './writerStudioTypes';
import { SigningProgressChip } from './SigningProgressChip';

export type WriterStudioHeaderProps = Pick<WriterStudioAll, 'api' | 'project' | 'onOpenCreatorPortal' | 'chapters' | 'fusionHistory' | 'onLaunchFromBlueprint' | 'onResetProjectMemory' | 'showChapterRail' | 'setShowChapterRail' | 'showBibleRail' | 'setShowBibleRail' | 'setShowLaunchModal' | 'setLaunchModalInitialMode' | 'savingChapter' | 'isWriting' | 'exportingType' | 'confirmingResetMemory' | 'resettingMemory' | 'hasResidualMemory' | 'totalBookWords' | 'openForeshadowCount' | 'handleImportFromBlueprint' | 'handleExportBook' | 'handleTriggerResetMemory'>;

export function WriterStudioHeader({ api, project, onOpenCreatorPortal, chapters, fusionHistory, onLaunchFromBlueprint, onResetProjectMemory, showChapterRail, setShowChapterRail, showBibleRail, setShowBibleRail, setShowLaunchModal, setLaunchModalInitialMode, savingChapter, isWriting, exportingType, confirmingResetMemory, resettingMemory, hasResidualMemory, totalBookWords, openForeshadowCount, handleImportFromBlueprint, handleExportBook, handleTriggerResetMemory }: WriterStudioHeaderProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap">
            章节写作与设定工坊
          </h1>
          <Badge tone="cyber" size="sm" pill className="font-mono tabular-nums whitespace-nowrap">
            共 {chapters.length} 章 · 全书 {totalBookWords.toLocaleString()} 字
          </Badge>
          {openForeshadowCount > 0 && (
            <Badge tone="warning" size="sm" pill className="font-mono tabular-nums whitespace-nowrap">
              待回收伏笔 {openForeshadowCount}
            </Badge>
          )}
          <SigningProgressChip api={api} projectId={project.id} chapters={chapters} totalBookWords={totalBookWords} onOpenCreatorPortal={onOpenCreatorPortal} />
        </div>
        <p className="text-[11px] text-slate-400 mt-0.5 truncate">
          单章默认按 <span className="font-mono text-accent-ink font-semibold">4000 字</span> 四幕接力引擎成稿；自动融合拆书/融书基因、角色圣经与待回收伏笔。
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <Button
          onClick={() => {
            if (showChapterRail || showBibleRail) {
              setShowChapterRail(false);
              setShowBibleRail(false);
            } else {
              setShowChapterRail(true);
              setShowBibleRail(true);
            }
          }}
          className="px-2.5 whitespace-nowrap"
          title="一键收起/恢复左右两侧栏，进入沉浸宽屏写作模式"
        >
          {showChapterRail || showBibleRail ? (
            <>
              <Maximize2 className="w-3.5 h-3.5 text-cyber-ink" />
              专注写作
            </>
          ) : (
            <>
              <Minimize2 className="w-3.5 h-3.5 text-accent-ink" />
              恢复三栏
            </>
          )}
        </Button>
        {fusionHistory.length > 0 && (
          <Button
            variant="tinted"
            tone="accent"
            onClick={() => {
              if (onLaunchFromBlueprint) {
                setLaunchModalInitialMode('apply-current');
                setShowLaunchModal(true);
              } else {
                void handleImportFromBlueprint();
              }
            }}
            disabled={savingChapter}
            className="px-2.5 whitespace-nowrap"
          >
            <GitMerge className="w-3.5 h-3.5" />
            蓝图立项 ({fusionHistory.length})
          </Button>
        )}
        {onResetProjectMemory && (chapters.length > 0 || hasResidualMemory) && (
          <Button
            variant="danger"
            onClick={() => void handleTriggerResetMemory(false)}
            disabled={resettingMemory || isWriting}
            title="一键彻底清空本书的旧正文、角色卡、伏笔、记忆账本、旧设定与短剧缓存"
            // 第二次点击才真清空：确认态换成实底，一眼看得出状态变了
            className={`px-2.5 gap-1 whitespace-nowrap ${
              confirmingResetMemory ? 'bg-danger hover:bg-danger text-white dark:text-canvas border-danger shadow-sm' : ''
            }`}
          >
            {resettingMemory ? <Spinner /> : <Trash2 className="w-3.5 h-3.5" />}
            {confirmingResetMemory ? '再次点击确认清空' : '清空本书记忆'}
          </Button>
        )}
        <Button
          onClick={() => void handleExportBook('txt')}
          disabled={exportingType !== null}
          className="px-2.5 gap-1 whitespace-nowrap"
        >
          {exportingType === 'txt' ? (
            <Spinner className="text-cyber-ink" />
          ) : (
            <Download className="w-3.5 h-3.5 text-cyber-ink" />
          )}
          导出 TXT
        </Button>
        <Button
          onClick={() => void handleExportBook('md')}
          disabled={exportingType !== null}
          className="px-2.5 gap-1 whitespace-nowrap"
        >
          {exportingType === 'md' ? (
            <Spinner className="text-accent-ink" />
          ) : (
            <BookOpen className="w-3.5 h-3.5 text-accent-ink" />
          )}
          导出全集 MD
        </Button>
      </div>
    </div>
  );
}
