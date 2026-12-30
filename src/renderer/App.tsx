import type { ReactElement } from 'react';
import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { ACCENT_PRESETS, THEME_PRESETS } from '@shared/constants';
import { useDesktopApi } from '@renderer/hooks/useDesktopApi';
import { isLlmReady } from './app/appHelpers';
import { buildNavItems } from './app/navItems';
import { SidebarNav } from './app/SidebarNav';
import { TabContent } from './app/TabContent';
import type { TabActions } from './app/TabContent';
import { ThemeMenu } from './app/ThemeMenu';
import { TitleBar } from './app/TitleBar';
import { TitleBarActions } from './app/TitleBarActions';
import { ToastStack } from './app/ToastStack';
import { WorkspaceErrorScreen, WorkspaceLoadingScreen } from './app/WorkspaceStatusScreens';
import { useAppSession } from './app/useAppSession';
import { useAppearance } from './app/useAppearance';
import { useBatchPolish } from './app/useBatchPolish';
import { useDeAiBridge } from './app/useDeAiBridge';
import { useExportProject } from './app/useExportProject';
import { useInlineTitleEdit } from './app/useInlineTitleEdit';
import { useLibraryActions } from './app/useLibraryActions';
import { useMenuDismiss } from './app/useMenuDismiss';
import { useProjectActions } from './app/useProjectActions';
import { useToasts } from './app/useToasts';
import { useWorkspaceLoader } from './app/useWorkspaceLoader';
import { useWorkspaceMutations } from './app/useWorkspaceMutations';

export type { NavTab, ToastLevel } from './app/appTypes';

export function App(): ReactElement {
  const { api, isElectron } = useDesktopApi();
  const session = useAppSession();
  const {
    workspace,
    loadingWorkspace,
    loadError,
    activeTab,
    setActiveTab,
    writerBgStatus,
    videoBgStatus,
    isEditingTitle,
    titleDraft,
    setTitleDraft,
    setPublishInitialSubTab,
    projectMenuOpen,
    setProjectMenuOpen,
    themeMenuOpen,
    setThemeMenuOpen,
  } = session;
  const { toasts, dismissToast, notify } = useToasts(session.isMountedRef);
  const { loadWorkspaceData } = useWorkspaceLoader(api, session);
  const {
    handleProjectUpdated,
    applyNewWorkspaceSnapshot,
    handleChaptersSaved,
    handleCharactersSaved,
    handleForeshadowsSaved,
    handleStoryLedgerSaved,
    handleDramaEpisodesUpdated,
    handleSettingsSaved,
  } = useWorkspaceMutations(session);
  const {
    handleBookDeconstructed,
    handleRemoveDeconstructedBook,
    handleClearDeconstructedBooks,
    handleRemoveFusionBlueprint,
    handleClearFusionHistory,
    handleBlueprintGenerated,
  } = useLibraryActions(api, session, notify);
  const {
    newProjectTitle,
    setNewProjectTitle,
    switchingProject,
    handleCreateProject,
    handleSwitchProject,
    handleDeleteProject,
    handleLaunchFromBlueprint,
    handleResetProjectMemory,
  } = useProjectActions(api, session, notify, applyNewWorkspaceSnapshot);
  const {
    titleInputRef,
    savingTitle,
    handleApplyProjectTitle,
    handleStartEditTitle,
    handleCommitInlineTitle,
    handleInlineTitleKeyDown,
  } = useInlineTitleEdit(api, session, notify, handleProjectUpdated);
  const { handleSendChapterToDeAi, handleWriteBackToChapter, handleChapterScored, handleSendToDeAi } = useDeAiBridge(
    api,
    session,
    notify,
    handleChaptersSaved,
  );
  const polish = useBatchPolish(api, session, notify);
  const { currentThemeId, currentAccentId, handleQuickAppearanceChange } = useAppearance(
    api,
    session,
    notify,
  );
  const { headerMenusRef } = useMenuDismiss(session);
  const { exportingProject, handleExportWholeProject } = useExportProject(api, session, notify);

  if (loadingWorkspace) {
    return <WorkspaceLoadingScreen />;
  }
  if (loadError || !workspace) {
    return (
      <WorkspaceErrorScreen loadError={loadError} onRetry={() => void loadWorkspaceData()} />
    );
  }

  const activeThemePreset =
    THEME_PRESETS.find((item) => item.id === currentThemeId) ?? THEME_PRESETS[0];
  const activeAccentPreset =
    ACCENT_PRESETS.find((item) => item.id === currentAccentId) ?? ACCENT_PRESETS[0];
  const effectiveAccentHex =
    activeAccentPreset.id === 'theme-default'
      ? activeThemePreset.accentHex
      : activeAccentPreset.hex;

  const hasLlmConfigured = isLlmReady(workspace.settings);
  const navItems = buildNavItems(workspace, writerBgStatus, videoBgStatus, polish.running ? `精修中 · ${polish.done}/${polish.total} 章` : null);
  const actions: TabActions = {
    polish,
    handleProjectUpdated,
    applyNewWorkspaceSnapshot,
    handleApplyProjectTitle,
    handleCreateProject,
    handleBookDeconstructed,
    handleRemoveDeconstructedBook,
    handleClearDeconstructedBooks,
    handleBlueprintGenerated,
    handleRemoveFusionBlueprint,
    handleClearFusionHistory,
    handleLaunchFromBlueprint,
    handleSendToDeAi,
    handleResetProjectMemory,
    handleChaptersSaved,
    handleCharactersSaved,
    handleForeshadowsSaved,
    handleStoryLedgerSaved,
    handleSendChapterToDeAi,
    handleDramaEpisodesUpdated,
    handleSettingsSaved,
    handleWriteBackToChapter, handleChapterScored,
    handleQuickAppearanceChange,
  };

  return (
    <div className="h-screen w-screen bg-canvas text-slate-100 flex flex-col overflow-hidden">
      <TitleBar
        workspace={workspace}
        isEditingTitle={isEditingTitle}
        titleDraft={titleDraft}
        setTitleDraft={setTitleDraft}
        savingTitle={savingTitle}
        titleInputRef={titleInputRef}
        headerMenusRef={headerMenusRef}
        handleStartEditTitle={handleStartEditTitle}
        handleCommitInlineTitle={handleCommitInlineTitle}
        handleInlineTitleKeyDown={handleInlineTitleKeyDown}
      >
        <ThemeMenu
          themeMenuOpen={themeMenuOpen}
          setThemeMenuOpen={setThemeMenuOpen}
          setProjectMenuOpen={setProjectMenuOpen}
          setActiveTab={setActiveTab}
          activeThemePreset={activeThemePreset}
          activeAccentPreset={activeAccentPreset}
          effectiveAccentHex={effectiveAccentHex}
          currentThemeId={currentThemeId}
          currentAccentId={currentAccentId}
          handleQuickAppearanceChange={handleQuickAppearanceChange}
        />
        <TitleBarActions
          workspace={workspace}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          setThemeMenuOpen={setThemeMenuOpen}
          projectMenuOpen={projectMenuOpen}
          setProjectMenuOpen={setProjectMenuOpen}
          setPublishInitialSubTab={setPublishInitialSubTab}
          writerBgStatus={writerBgStatus}
          videoBgStatus={videoBgStatus}
          isElectron={isElectron}
          hasLlmConfigured={hasLlmConfigured}
          exportingProject={exportingProject}
          handleExportWholeProject={handleExportWholeProject}
          newProjectTitle={newProjectTitle}
          setNewProjectTitle={setNewProjectTitle}
          switchingProject={switchingProject}
          handleSwitchProject={handleSwitchProject}
          handleDeleteProject={handleDeleteProject}
          handleCreateProject={handleCreateProject}
        />
      </TitleBar>

      {/* Main Studio Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <SidebarNav
          workspace={workspace}
          navItems={navItems}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          hasLlmConfigured={hasLlmConfigured}
        />

        {/* Main Workspace Canvas */}
        <main className="flex-1 min-w-0 min-h-0 overflow-y-auto bg-canvas">
          <Suspense
            fallback={
              <div className="h-full flex items-center justify-center p-10 text-xs text-slate-400 gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-accent" />
                <span>正在加载功能面板…</span>
              </div>
            }
          >
            <TabContent
              api={api}
              workspace={workspace}
              hasLlmConfigured={hasLlmConfigured}
              session={session}
              actions={actions}
              notify={notify}
            />
          </Suspense>
        </main>
      </div>

      {/* Bottom-Right Non-Blocking Toast Notification Stack */}
      <ToastStack toasts={toasts} dismissToast={dismissToast} />
    </div>
  );
}
