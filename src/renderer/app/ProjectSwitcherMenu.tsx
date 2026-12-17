import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Layers, Plus, Trash2, X } from 'lucide-react';
import type { CreateProjectRequest, WorkspaceState } from '@shared/types';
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
  return (
    <>
          {/* Multi-project switcher button */}
          <button
            type="button"
            onClick={() => {
              setProjectMenuOpen((prev) => !prev);
              setThemeMenuOpen(false);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors"
            title="切换或新建多本小说作品工程"
          >
            <Layers className="w-3.5 h-3.5 text-cyber" />
            <span>书库 ({workspace.projects.length})</span>
          </button>

          {projectMenuOpen && (
            <div className="absolute right-0 top-11 w-[340px] rounded-2xl bg-surface border border-border shadow-2xl p-3.5 space-y-3 z-50">
              <div className="flex items-center justify-between pb-2 border-b border-border/80">
                <span className="text-xs font-semibold text-slate-100">多本作品工程管理</span>
                <button
                  type="button"
                  onClick={() => setProjectMenuOpen(false)}
                  className="p-0.5 text-slate-400 hover:text-slate-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-0.5">
                {workspace.projects.map((item) => {
                  const isCurrent = item.id === workspace.project.id;
                  return (
                    <div
                      key={item.id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                        isCurrent
                          ? 'bg-accent/15 border-accent/50'
                          : 'bg-panel/70 border-border hover:border-slate-500'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={switchingProject}
                        onClick={() => void handleSwitchProject(item.id)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div className="text-xs font-semibold text-slate-100 truncate">
                          {item.title}
                        </div>
                        <div className="text-[10px] font-mono tabular-nums text-slate-400 mt-0.5">
                          {item.chapterCount} 章 · {item.totalWordCount.toLocaleString()} 字
                          {isCurrent ? ' · 当前打开' : ''}
                        </div>
                      </button>
                      {workspace.projects.length > 1 && (
                        <button
                          type="button"
                          disabled={switchingProject}
                          onClick={() => void handleDeleteProject(item.id)}
                          title="删除该工程"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-border/80 flex gap-1.5">
                <input
                  type="text"
                  value={newProjectTitle}
                  onChange={(e) => setNewProjectTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newProjectTitle.trim()) {
                      e.preventDefault();
                      void handleCreateProject({ title: newProjectTitle.trim() }, 'project');
                    }
                  }}
                  placeholder="输入新书名快速建工程…"
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60"
                />
                <button
                  type="button"
                  disabled={switchingProject || !newProjectTitle.trim()}
                  onClick={() => void handleCreateProject({ title: newProjectTitle.trim() }, 'project')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white disabled:opacity-45 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  新建
                </button>
              </div>
            </div>
          )}
    </>
  );
}
