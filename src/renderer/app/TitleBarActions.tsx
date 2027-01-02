import { useSyncExternalStore, type Dispatch, type ReactElement, type SetStateAction } from 'react';
import { Cpu, Download, QrCode, Zap } from 'lucide-react';
import type { CreateProjectRequest, WorkspaceState } from '@shared/types';
import { Badge } from '@renderer/components/ui/Badge';
import { Button } from '@renderer/components/ui/Button';
import { Spinner } from '@renderer/components/ui/Spinner';
import { getLlmStatusBadgeText } from './appHelpers';
import type { BackgroundStatus, NavTab, PublishSubTab } from './appTypes';
import { WriterProgressText } from './SessionViews';
import type { WriterStatus } from './sessionText';
import { ProjectSwitcherMenu } from './ProjectSwitcherMenu';

export interface TitleBarActionsProps {
  readonly workspace: WorkspaceState;
  readonly activeTab: NavTab;
  readonly setActiveTab: Dispatch<SetStateAction<NavTab>>;
  readonly setThemeMenuOpen: Dispatch<SetStateAction<boolean>>;
  readonly projectMenuOpen: boolean;
  readonly setProjectMenuOpen: Dispatch<SetStateAction<boolean>>;
  readonly setPublishInitialSubTab: Dispatch<SetStateAction<PublishSubTab>>;
  readonly writerStatus: WriterStatus;
  readonly videoBgStatus: BackgroundStatus | null;
  readonly hasDesktopApi: boolean;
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
  writerStatus,
  videoBgStatus,
  hasDesktopApi,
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
  const writing = useSyncExternalStore(writerStatus.subscribe, writerStatus.busy);
  return (
    <>
      {/* Quick 1-click entry to 8-platform QR-code creator login center */}
      <Button
        variant="tinted"
        tone="success"
        size="sm"
        onClick={() => {
          setThemeMenuOpen(false);
          setProjectMenuOpen(false);
          setPublishInitialSubTab('portal');
          setActiveTab('publish');
        }}
        title="打开番茄/起点/七猫/纵横/飞卢/晋江/书旗/17K 八大网文平台扫码登录中心"
      >
        <QrCode className="w-3.5 h-3.5" />
        <span>平台扫码</span>
      </Button>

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

      {writing && activeTab !== 'writer' && (
        <Button
          variant="tinted"
          tone="accent"
          size="sm"
          onClick={() => setActiveTab('writer')}
          title="小说正在后台持续写作，点击返回写作工坊查看实时正文"
          className="animate-pulse"
        >
          <Spinner />
          <span className="max-w-[190px] truncate">后台写作：<WriterProgressText status={writerStatus} /></span>
        </Button>
      )}

      {videoBgStatus?.active && activeTab !== 'video' && (
        <Button
          variant="tinted"
          tone="cyber"
          size="sm"
          onClick={() => setActiveTab('video')}
          title="AI 短剧正在后台渲染合成，点击返回查看进度"
          className="animate-pulse"
        >
          <Spinner />
          <span className="max-w-[170px] truncate">后台制片：{videoBgStatus.label}</span>
        </Button>
      )}

      {!hasDesktopApi && (
        <Badge tone="warning" size="md" pill={false} className="hidden md:inline-flex px-2 py-1 font-medium">
          预览模式
        </Badge>
      )}

      <Button
        variant={hasLlmConfigured ? 'tinted' : 'secondary'}
        tone="cyber"
        size="sm"
        onClick={() => setActiveTab('settings')}
        title="点击配置大模型与抓取接口"
      >
        {hasLlmConfigured ? <Cpu className="w-3.5 h-3.5 shrink-0" /> : <Zap className="w-3.5 h-3.5 text-accent shrink-0" />}
        <span className="max-w-[180px] truncate">{hasLlmConfigured ? getLlmStatusBadgeText(workspace.settings) : '未接入 AI'}</span>
      </Button>

      <Button variant="primary" size="sm" onClick={() => void handleExportWholeProject()} disabled={exportingProject}>
        {exportingProject ? <Spinner /> : <Download className="w-3.5 h-3.5" />}
        导出项目
      </Button>
    </>
  );
}
