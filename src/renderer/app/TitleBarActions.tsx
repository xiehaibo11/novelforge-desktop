import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Cpu, Download, Loader2, QrCode, Zap } from 'lucide-react';
import type { CreateProjectRequest, WorkspaceState } from '@shared/types';
import { getLlmStatusBadgeText } from './appHelpers';
import type { BackgroundStatus, NavTab, PublishSubTab } from './appTypes';
import { ProjectSwitcherMenu } from './ProjectSwitcherMenu';

export interface TitleBarActionsProps {
  readonly workspace: WorkspaceState;
  readonly activeTab: NavTab;
  readonly setActiveTab: Dispatch<SetStateAction<NavTab>>;
  readonly setThemeMenuOpen: Dispatch<SetStateAction<boolean>>;
  readonly projectMenuOpen: boolean;
  readonly setProjectMenuOpen: Dispatch<SetStateAction<boolean>>;
  readonly setPublishInitialSubTab: Dispatch<SetStateAction<PublishSubTab>>;
  readonly writerBgStatus: BackgroundStatus | null;
  readonly videoBgStatus: BackgroundStatus | null;
  readonly isElectron: boolean;
  readonly hasLlmConfigured: boolean;
  readonly exportingProject: boolean;
  readonly handleExportWholeProject: () => Promise<void>;
  readonly newProjectTitle: string;
  readonly setNewProjectTitle: Dispatch<SetStateAction<string>>;
  readonly switchingProject: boolean;
  readonly handleSwitchProject: (projectId: string) => Promise<void>;
  readonly handleDeleteProject: (projectId: string) => Promise<void>;
  readonly handleCreateProject: (req: CreateProjectRequest, jumpTab?: NavTab) => Promise<void>;
}

export function TitleBarActions({
  workspace,
  activeTab,
  setActiveTab,
  setThemeMenuOpen,
  projectMenuOpen,
  setProjectMenuOpen,
  setPublishInitialSubTab,
  writerBgStatus,
  videoBgStatus,
  isElectron,
  hasLlmConfigured,
  exportingProject,
  handleExportWholeProject,
  newProjectTitle,
  setNewProjectTitle,
  switchingProject,
  handleSwitchProject,
  handleDeleteProject,
  handleCreateProject,
}: TitleBarActionsProps): ReactElement {
  return (
    <>
          {/* Quick 1-click entry to 8-platform QR-code creator login center */}
          <button
            type="button"
            onClick={() => {
              setThemeMenuOpen(false);
              setProjectMenuOpen(false);
              setPublishInitialSubTab('portal');
              setActiveTab('publish');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 transition-colors"
            title="打开番茄/起点/七猫/纵横/飞卢/晋江/书旗/17K 八大网文平台扫码登录中心"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>平台扫码</span>
          </button>

          <ProjectSwitcherMenu
            workspace={workspace}
            projectMenuOpen={projectMenuOpen}
            setProjectMenuOpen={setProjectMenuOpen}
            setThemeMenuOpen={setThemeMenuOpen}
            switchingProject={switchingProject}
            newProjectTitle={newProjectTitle}
            setNewProjectTitle={setNewProjectTitle}
            handleSwitchProject={handleSwitchProject}
            handleDeleteProject={handleDeleteProject}
            handleCreateProject={handleCreateProject}
          />

          {writerBgStatus?.active && activeTab !== 'writer' && (
            <button
              type="button"
              onClick={() => setActiveTab('writer')}
              title="小说正在后台持续写作，点击返回写作工坊查看实时正文"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-accent/15 hover:bg-accent/25 text-accent border border-accent/45 animate-pulse transition-colors"
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span className="max-w-[190px] truncate">后台写作：{writerBgStatus.label}</span>
            </button>
          )}

          {videoBgStatus?.active && activeTab !== 'video' && (
            <button
              type="button"
              onClick={() => setActiveTab('video')}
              title="AI 短剧正在后台渲染合成，点击返回查看进度"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/45 animate-pulse transition-colors"
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span className="max-w-[170px] truncate">后台制片：{videoBgStatus.label}</span>
            </button>
          )}

          {!isElectron && (
            <span className="hidden md:inline-flex items-center px-2 py-1 rounded-lg text-[11px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/25">
              预览模式
            </span>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            title="点击配置大模型与抓取接口"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              hasLlmConfigured
                ? 'bg-cyber/15 text-cyber border-cyber/35 hover:bg-cyber/20'
                : 'bg-panel text-slate-300 border-border hover:border-slate-600'
            }`}
          >
            {hasLlmConfigured ? (
              <Cpu className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Zap className="w-3.5 h-3.5 text-accent shrink-0" />
            )}
            <span className="max-w-[180px] truncate">
              {hasLlmConfigured
                ? getLlmStatusBadgeText(workspace.settings)
                : '本地引擎'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportWholeProject()}
            disabled={exportingProject}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent/90 hover:bg-accent text-white shadow-sm transition-colors disabled:opacity-50"
          >
            {exportingProject ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            导出项目
          </button>
    </>
  );
}
