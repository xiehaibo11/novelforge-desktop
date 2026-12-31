import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Layers, Plus, Trash2 } from 'lucide-react';
import type { CreateProjectRequest, WorkspaceState } from '@shared/types';
import { Button } from '@renderer/components/ui/Button';
import { IconButton } from '@renderer/components/ui/IconButton';
import { Input } from '@renderer/components/ui/Input';
import { Popover, PopoverContent, PopoverTrigger } from '@renderer/components/ui/Popover';
import { isEnterKey } from '@renderer/components/ui/keyboard';
import type { NavTab } from './appTypes';

export interface ProjectSwitcherMenuProps {
  readonly workspace: WorkspaceState;
  readonly projectMenuOpen: boolean;
  readonly setProjectMenuOpen: Dispatch<SetStateAction<boolean>>;
  readonly setThemeMenuOpen: Dispatch<SetStateAction<boolean>>;
  readonly switchingProject: boolean;
  readonly newProjectTitle: string;
  readonly setNewProjectTitle: Dispatch<SetStateAction<string>>;
  readonly handleSwitchProject: (projectId: string) => Promise<void>;
  readonly handleDeleteProject: (projectId: string) => Promise<void>;
  readonly handleCreateProject: (req: CreateProjectRequest, jumpTab?: NavTab) => Promise<void>;
}

export function ProjectSwitcherMenu({
  workspace,
  projectMenuOpen,
  setProjectMenuOpen,
  setThemeMenuOpen,
  switchingProject,
  newProjectTitle,
  setNewProjectTitle,
  handleSwitchProject,
  handleDeleteProject,
  handleCreateProject,
}: ProjectSwitcherMenuProps): ReactElement {
  const createTitle = newProjectTitle.trim();
  const create = (): void => {
    void handleCreateProject({ title: createTitle }, 'project');
  };
  return (
    <Popover
      open={projectMenuOpen}
      onOpenChange={(open) => {
        setProjectMenuOpen(open);
        if (open) setThemeMenuOpen(false);
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="secondary" size="sm" title="切换或新建多本小说作品工程">
          <Layers className="w-3.5 h-3.5 text-cyber" />
          <span>书库 ({workspace.projects.length})</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[340px] p-3.5 space-y-3">
        <div className="pb-2 border-b border-border/80">
          <span className="text-xs font-semibold text-slate-100">多本作品工程管理</span>
        </div>

        <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-0.5">
          {workspace.projects.map((item) => {
            const isCurrent = item.id === workspace.project.id;
            return (
              <div
                key={item.id}
                className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                  isCurrent ? 'bg-accent/15 border-accent/50' : 'bg-panel/70 border-border hover:border-slate-500'
                }`}
              >
                <Button
                  variant="ghost"
                  size="xs"
                  disabled={switchingProject}
                  onClick={() => void handleSwitchProject(item.id)}
                  className="flex-1 min-w-0 flex-col items-start gap-0 text-left px-1 py-0.5 hover:bg-transparent"
                >
                  <span className="block w-full text-xs font-semibold text-slate-100 truncate">{item.title}</span>
                  <span className="block w-full text-[10px] font-mono tabular-nums text-slate-400 mt-0.5">
                    {item.chapterCount} 章 · {item.totalWordCount.toLocaleString()} 字
                    {isCurrent ? ' · 当前打开' : ''}
                  </span>
                </Button>
                {workspace.projects.length > 1 && (
                  <IconButton
                    aria-label={`删除工程《${item.title}》`}
                    tone="danger"
                    disabled={switchingProject}
                    onClick={() => void handleDeleteProject(item.id)}
                    className="p-1.5 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </IconButton>
                )}
              </div>
            );
          })}
        </div>

        <div className="pt-2 border-t border-border/80 flex gap-1.5">
          <Input
            size="xs"
            value={newProjectTitle}
            onChange={(e) => setNewProjectTitle(e.target.value)}
            onKeyDown={(e) => {
              if (isEnterKey(e) && createTitle) {
                e.preventDefault();
                create();
              }
            }}
            placeholder="输入新书名快速建工程…"
            aria-label="新书名"
            className="flex-1 min-w-0 py-1.5"
          />
          <Button variant="primary" size="sm" disabled={switchingProject || !createTitle} onClick={create} className="shrink-0">
            <Plus className="w-3.5 h-3.5" />
            新建
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
