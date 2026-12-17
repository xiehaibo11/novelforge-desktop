import type { FormEvent, ReactElement } from 'react';
import { Download, Loader2, Save } from 'lucide-react';
import type { NovelProject } from '@shared/types';
import { formatUpdatedAt } from './formatters';

export interface ProjectTitleHeaderProps {
  readonly project: NovelProject;
  readonly isDirty: boolean;
  readonly saving: boolean;
  readonly exporting: boolean;
  readonly handleSaveProject: (event?: FormEvent) => Promise<void>;
  readonly handleExportMarkdown: () => Promise<void>;
}

export function ProjectTitleHeader({
  project,
  isDirty,
  saving,
  exporting,
  handleSaveProject,
  handleExportMarkdown,
}: ProjectTitleHeaderProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">
            项目设定与爆款标题工坊
          </h1>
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
          打磨核心脑洞、金手指与题材调性，一键批量孵化高点击率番茄爆款书名。
        </p>
      </div>

      <div className="flex items-center gap-2.5">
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
          保存项目设定
        </button>
      </div>
    </div>
  );
}
