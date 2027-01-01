import type { FormEvent, ReactElement } from 'react';
import { Download, PanelLeftClose, PanelLeftOpen, PenTool, Save } from 'lucide-react';
import type { NovelProject } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { formatUpdatedAt } from './formatters';

export interface ProjectTitleHeaderProps {
  readonly project: NovelProject;
  readonly isDirty: boolean;
  readonly saving: boolean;
  readonly exporting: boolean;
  readonly cardCollapsed?: boolean;
  readonly onToggleCardCollapsed?: () => void;
  readonly onJumpToWriter?: () => void;
  readonly handleSaveProject: (event?: FormEvent) => Promise<boolean>;
  readonly handleExportMarkdown: () => Promise<void>;
}

/** 作品设定页头：保存状态、收起项目卡、导出、保存与进入写作工坊 */
export function ProjectTitleHeader({
  project,
  isDirty,
  saving,
  exporting,
  cardCollapsed = false,
  onToggleCardCollapsed,
  onJumpToWriter,
  handleSaveProject,
  handleExportMarkdown,
}: ProjectTitleHeaderProps): ReactElement {
  async function handleSaveAndJump(): Promise<void> {
    if (!onJumpToWriter) return;
    if (!isDirty) {
      onJumpToWriter();
      return;
    }
    const ok = await handleSaveProject();
    if (ok) onJumpToWriter();
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">作品设定 · AI 立项工坊</h1>
          {isDirty ? (
            <Badge tone="warning" size="md" pill className="px-2">
              有未保存修改
            </Badge>
          ) : (
            <Badge size="md" pill className="px-2 font-mono tabular-nums font-normal text-slate-400">
              更新于 {formatUpdatedAt(project.updatedAt)}
            </Badge>
          )}
        </div>
        <p className="text-sm text-slate-400 mt-1">
          与 AI 立项导师流式对话孵化全新原创或二次创作新书，支持动态加载创作技能、调用全网查重与拆书热榜工具。
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onToggleCardCollapsed && (
          <Button size="md" onClick={onToggleCardCollapsed} className="px-3 rounded-lg text-slate-300">
            {cardCollapsed ? <PanelLeftOpen className="w-4 h-4 text-cyber-ink" /> : <PanelLeftClose className="w-4 h-4 text-slate-400" />}
            {cardCollapsed ? '展开左侧项目卡' : '全屏专注对话'}
          </Button>
        )}
        <Button size="lg" onClick={() => void handleExportMarkdown()} disabled={exporting} className="px-3.5 rounded-lg">
          {exporting ? <Spinner className="w-4 h-4" /> : <Download className="w-4 h-4 text-cyber-ink" />}
          导出 Markdown
        </Button>
        <Button
          variant={isDirty ? 'tinted' : 'secondary'}
          size="lg"
          onClick={() => void handleSaveProject()}
          disabled={saving}
          className="rounded-lg"
        >
          {saving ? <Spinner className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          保存作品设定
        </Button>
        {onJumpToWriter && (
          <Button
            variant="primary"
            size="lg"
            onClick={() => void handleSaveAndJump()}
            disabled={saving}
            className="rounded-lg shadow-sm shadow-accent/20"
          >
            {saving ? <Spinner className="w-4 h-4" /> : <PenTool className="w-4 h-4" />}
            {isDirty ? '保存并去写书' : '进入写作工坊'}
          </Button>
        )}
      </div>
    </div>
  );
}
