import type { FormEvent, ReactElement } from 'react';
import { Download, Loader2, PanelLeftClose, PanelLeftOpen, Save } from 'lucide-react';
import type { NovelProject } from '@shared/types';
import { formatUpdatedAt } from './formatters';

export interface ProjectTitleHeaderProps {
  readonly project: NovelProject;
  readonly isDirty: boolean;
  readonly saving: boolean;
  readonly exporting: boolean;
  readonly cardCollapsed?: boolean;
  readonly onToggleCardCollapsed?: () => void;
  readonly handleSaveProject: (event?: FormEvent) => Promise<void>;
  readonly handleExportMarkdown: () => Promise<void>;
}

export function ProjectTitleHeader({
  project,
  isDirty,
  saving,
  exporting,
  cardCollapsed = false,
  onToggleCardCollapsed,
  handleSaveProject,
  handleExportMarkdown,
}: ProjectTitleHeaderProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">作品设定 · AI 立项工坊</h1>
          {isDirty ? (
            <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
              有未保存修改
            </span>
          ) : (
            <span className="px-2 py-0.5 text-xs font-mono tabular-nums rounded-full bg-surface text-slate-400 border border-border">
              更新于 {formatUpdatedAt(project.updatedAt)}
            </span>
          )}
        </div>
        <p className="text-sm text-slate-400 mt-1">
          与 AI 立项导师流式对话孵化全新原创或二次创作新书，支持动态加载创作技能、调用全网查重与拆书热榜工具。
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onToggleCardCollapsed && (
          <button
            type="button"
            onClick={onToggleCardCollapsed}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-panel hover:bg-panel/80 text-slate-300 border border-border transition-colors"
          >
            {cardCollapsed ? <PanelLeftOpen className="w-4 h-4 text-cyber" /> : <PanelLeftClose className="w-4 h-4 text-slate-400" />}
            {cardCollapsed ? '展开左侧项目卡' : '全屏专注对话'}
          </button>
        )}
        <button
          type="button"
          onClick={() => void handleExportMarkdown()}
          disabled={exporting}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-panel hover:bg-panel/80 text-slate-200 border border-border transition-colors disabled:opacity-50"
        >
          {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 text-cyber" />}
          导出 Markdown
        </button>
        <button
          type="button"
          onClick={() => void handleSaveProject()}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/20 transition-colors disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          保存作品设定
        </button>
      </div>
    </div>
  );
}
