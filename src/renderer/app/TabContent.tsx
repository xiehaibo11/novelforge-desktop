import { chapterMetrics } from './chapterMetrics';
import { DeAiEditorTab } from './SessionViews';
import type { ReactElement } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type {
  AppSettings,
  AppearanceConfig,
  CharacterCard,
  ChapterItem,
  CreateProjectRequest,
  DeconstructedBook,
  DramaEpisode,
  FusionBlueprint,
  ForeshadowItem,
  LaunchFromBlueprintRequest,
  NovelProject,
  StoryLedger,
  WorkspaceState,
} from '@shared/types';
import type { AppNotify, NavTab } from './appTypes';
import {
  FanqieRadarView,
  FusionStudioView,
  ProjectTitleView,
  PublishCenterView,
  SettingsView,
  VideoDramaStudioView,
  WriterStudioView,
} from './lazyViews';
import { TabErrorBoundary } from './TabErrorBoundary';
import type { AppSession } from './useAppSession';
import type { BatchPolish } from './useBatchPolish';

export interface TabActions {
  readonly polish: BatchPolish;
  readonly handleProjectUpdated: (updated: NovelProject) => void;
  readonly applyNewWorkspaceSnapshot: (next: WorkspaceState) => void;
  readonly handleApplyProjectTitle: (newTitle: string) => Promise<void>;
  readonly handleCreateProject: (req: CreateProjectRequest, jumpTab?: NavTab) => Promise<void>;
  readonly handleBookDeconstructed: (book: DeconstructedBook) => void;
  readonly handleRemoveDeconstructedBook: (id: string) => Promise<void>;
  readonly handleClearDeconstructedBooks: () => Promise<void>;
  readonly handleBlueprintGenerated: (blueprint: FusionBlueprint) => void;
  readonly handleRemoveFusionBlueprint: (id: string) => Promise<void>;
  readonly handleClearFusionHistory: () => Promise<void>;
  readonly handleLaunchFromBlueprint: (req: LaunchFromBlueprintRequest, autoStartWrite: boolean) => Promise<void>;
  readonly handleSendToDeAi: (openingSample: string) => void;
  readonly handleResetProjectMemory: () => Promise<void>;
  readonly handleChaptersSaved: (nextChapters: ChapterItem[], projectId?: string) => void;
  readonly handleCharactersSaved: (nextCharacters: CharacterCard[]) => void;
  readonly handleForeshadowsSaved: (nextForeshadows: ForeshadowItem[]) => void;
  readonly handleStoryLedgerSaved: (nextLedger: StoryLedger) => void;
  readonly handleSendChapterToDeAi: (chapter: ChapterItem) => void;
  readonly handleDramaEpisodesUpdated: (nextEpisodes: DramaEpisode[]) => void;
  readonly handleSettingsSaved: (nextSettings: AppSettings) => void;
  readonly handleWriteBackToChapter: (chapterId: string, content: string, aiScore?: number) => Promise<void>;
  readonly handleChapterScored: (chapterId: string, content: string, aiScore: number) => void;
  readonly handleQuickAppearanceChange: (patch: Partial<AppearanceConfig>) => Promise<void>;
}

export interface TabContentProps {
  readonly api: DesktopApi;
  readonly workspace: WorkspaceState;
  readonly hasLlmConfigured: boolean;
  readonly session: AppSession;
  readonly actions: TabActions;
  readonly notify: AppNotify;
}

export function TabContent({ api, workspace, hasLlmConfigured, session, actions, notify }: TabContentProps): ReactElement {
  const { activeTab, setActiveTab, visitedTabs, writerStatus, setVideoBgStatus,
    publishInitialSubTab, setPublishInitialSubTab, videoInitialChapterId,
    setVideoInitialChapterId, workspaceResetVersion, fanqieResponse, setFanqieResponse,
    fanqieBatchResponse, setFanqieBatchResponse, deAiBuffer,
    activeChapterId, setActiveChapterId, linkedDeAiChapterId, setLinkedDeAiChapterId,
    preselectedFusionIds, setPreselectedFusionIds, preferredTargetWords, autoWriteChapterId,
    setAutoWriteChapterId } = session;
  const { handleProjectUpdated, applyNewWorkspaceSnapshot, handleApplyProjectTitle,
    handleBookDeconstructed, handleRemoveDeconstructedBook, handleClearDeconstructedBooks,
    handleBlueprintGenerated, handleRemoveFusionBlueprint, handleClearFusionHistory,
    handleLaunchFromBlueprint, handleSendToDeAi, handleResetProjectMemory, handleChaptersSaved,
    handleCharactersSaved, handleForeshadowsSaved, handleStoryLedgerSaved,
    handleSendChapterToDeAi, handleDramaEpisodesUpdated, handleSettingsSaved,
    handleWriteBackToChapter, handleChapterScored, handleQuickAppearanceChange } = actions;
  return (
    <>
          {/* 常驻不卸载：没保存的设定和聊到一半的对话，切走再回来还在 */}
          <div className={activeTab === 'project' ? '' : 'hidden'}>
            <TabErrorBoundary>
              <ProjectTitleView
                api={api}
                project={workspace.project}
                settings={workspace.settings}
                deconstructedBooks={workspace.deconstructedBooks}
                hasWrittenChapters={chapterMetrics(workspace.chapters).written > 0}
                currentChapterNo={Math.max(1, workspace.chapters.length)}
                resetVersion={workspaceResetVersion}
                latestBlueprint={workspace.fusionHistory[0]}
                onProjectUpdated={handleProjectUpdated}
                onSettingsSaved={handleSettingsSaved}
                onWorkspaceReplaced={(nextWs, jumpToWriter) => {
                  applyNewWorkspaceSnapshot(nextWs);
                  if (jumpToWriter) setActiveTab('writer');
                }}
                onJumpToWriter={() => setActiveTab('writer')}
                onJumpToFusion={() => setActiveTab('fusion')}
                onJumpToSettings={() => setActiveTab('settings')}
                onNotify={(msg, lvl) => notify(msg, lvl)}
              />
            </TabErrorBoundary>
          </div>
          {activeTab === 'fanqie' && (
            <TabErrorBoundary>
              <FanqieRadarView
                api={api}
                deconstructedBooks={workspace.deconstructedBooks}
                cachedResponse={fanqieResponse}
                cachedBatchResponse={fanqieBatchResponse}
                onResponseChange={setFanqieResponse}
                onBatchResponseChange={setFanqieBatchResponse}
                onBookDeconstructed={handleBookDeconstructed}
                onJumpToFusion={() => setActiveTab('fusion')}
                onJumpToFusionWithBooks={(ids) => {
                  setPreselectedFusionIds(ids);
                  setActiveTab('fusion');
                }}
                onNotify={notify}
              />
            </TabErrorBoundary>
          )}
          {visitedTabs.includes('fusion') && (
            <div className={activeTab === 'fusion' ? '' : 'hidden'}>
              <TabErrorBoundary>
                <FusionStudioView
                  api={api}
                  project={workspace.project}
                  deconstructedBooks={workspace.deconstructedBooks}
                  fusionHistory={workspace.fusionHistory}
                  hasWrittenChapters={chapterMetrics(workspace.chapters).written > 0}
                  hasLlmConfigured={hasLlmConfigured}
                  resetVersion={workspaceResetVersion}
                  preselectedBookIds={preselectedFusionIds}
                  onPreselectedBookIdsConsumed={() => setPreselectedFusionIds(null)}
                  onBookDeconstructed={handleBookDeconstructed}
                  onRemoveBook={handleRemoveDeconstructedBook}
                  onClearBooks={handleClearDeconstructedBooks}
                  onBlueprintGenerated={handleBlueprintGenerated}
                  onBlueprintUpdated={handleBlueprintGenerated}
                  onRemoveBlueprint={handleRemoveFusionBlueprint}
                  onClearBlueprints={handleClearFusionHistory}
                  onApplyTitle={handleApplyProjectTitle}
                  onLaunchFromBlueprint={handleLaunchFromBlueprint}
                  onNavigateToWriter={() => setActiveTab('writer')}
                  onSendToDeAi={handleSendToDeAi}
                  onNavigateToFanqie={() => setActiveTab('fanqie')}
                  onNotify={(msg, lvl) => notify(msg, lvl)}
                />
              </TabErrorBoundary>
            </div>
          )}
          {visitedTabs.includes('writer') && (
            <div className={activeTab === 'writer' ? '' : 'hidden'}>
              <TabErrorBoundary>
                <WriterStudioView
                  api={api}
                  project={workspace.project}
                  projects={workspace.projects}
                  chapters={workspace.chapters}
                  characters={workspace.characters}
                  foreshadows={workspace.foreshadows}
                  storyLedger={workspace.storyLedger}
                  deconstructedBooks={workspace.deconstructedBooks}
                  fusionHistory={workspace.fusionHistory}
                  hasLlmConfigured={hasLlmConfigured}
                  resetVersion={workspaceResetVersion}
                  activeChapterId={activeChapterId}
                  preferredTargetWords={preferredTargetWords}
                  autoWriteChapterId={autoWriteChapterId}
                  onAutoWriteConsumed={() => setAutoWriteChapterId(null)}
                  onLaunchFromBlueprint={handleLaunchFromBlueprint}
                  onResetProjectMemory={handleResetProjectMemory}
                  onClearFusionHistory={handleClearFusionHistory}
                  onSelectChapterId={setActiveChapterId}
                  onProjectUpdated={handleProjectUpdated}
                  onChaptersSaved={handleChaptersSaved}
                  onCharactersSaved={handleCharactersSaved}
                  onForeshadowsSaved={handleForeshadowsSaved}
                  onStoryLedgerSaved={handleStoryLedgerSaved}
                  onSendChapterToDeAi={handleSendChapterToDeAi}
                  onJumpToVideoDrama={(chapterId) => {
                    setVideoInitialChapterId(chapterId);
                    setActiveTab('video');
                  }}
                  onJumpToPublish={() => setActiveTab('publish')}
                  onOpenCreatorPortal={() => {
                    setPublishInitialSubTab('portal');
                    setActiveTab('publish');
                  }}
                  skillSettings={workspace.settings.skills}
                  onJumpToSkillSettings={() => setActiveTab('settings')}
                  onGeneratingStateChange={writerStatus.update}
                  onNotify={(msg, lvl) => notify(msg, lvl)}
                />
              </TabErrorBoundary>
            </div>
          )}
          {visitedTabs.includes('video') && (
            <div className={activeTab === 'video' ? '' : 'hidden'}>
              <TabErrorBoundary>
                <VideoDramaStudioView
                  api={api}
                  project={workspace.project}
                  chapters={workspace.chapters}
                  episodes={workspace.dramaEpisodes}
                  settings={workspace.settings}
                  resetVersion={workspaceResetVersion}
                  initialChapterId={videoInitialChapterId}
                  onInitialChapterConsumed={() => setVideoInitialChapterId(null)}
                  onEpisodesUpdated={handleDramaEpisodesUpdated}
                  onSettingsSaved={handleSettingsSaved}
                  onRunningStateChange={setVideoBgStatus}
                  onNotify={(msg, lvl) => notify(msg, lvl)}
                />
              </TabErrorBoundary>
            </div>
          )}
          {visitedTabs.includes('deai') && (
            <div className={activeTab === 'deai' ? '' : 'hidden'}>
              <TabErrorBoundary>
                <DeAiEditorTab
                  api={api}
                  project={workspace.project}
                  chapters={workspace.chapters}
                  characters={workspace.characters}
                  storyLedger={workspace.storyLedger}
                  linkedChapterId={linkedDeAiChapterId}
                  hasLlmConfigured={hasLlmConfigured}
                  isActive={activeTab === 'deai'}
                  resetVersion={workspaceResetVersion}
                  buffer={deAiBuffer}
                  onSelectLinkedChapter={setLinkedDeAiChapterId}
                  onWriteBackToChapter={handleWriteBackToChapter}
                  onChapterScored={handleChapterScored}
                  onProjectDraftSynced={handleProjectUpdated}
                  onNotify={(msg, lvl) => notify(msg, lvl)}
                />
              </TabErrorBoundary>
            </div>
          )}

          {visitedTabs.includes('publish') && (
            <div className={activeTab === 'publish' ? '' : 'hidden'}>
              <TabErrorBoundary>
                <PublishCenterView
                  api={api}
                  polish={actions.polish}
                  project={workspace.project}
                  chapters={workspace.chapters}
                  settings={workspace.settings}
                  isActive={activeTab === 'publish'}
                  resetVersion={workspaceResetVersion}
                  initialSubTab={publishInitialSubTab}
                  onInitialSubTabConsumed={() => setPublishInitialSubTab(null)}
                  onChaptersSaved={handleChaptersSaved}
                  onSettingsSaved={handleSettingsSaved}
                  onJumpToWriter={(chapterId) => {
                    setActiveChapterId(chapterId);
                    setActiveTab('writer');
                  }}
                  onSendChapterToDeAi={handleSendChapterToDeAi}
                  onNotify={(msg, lvl) => notify(msg, lvl)}
                />
              </TabErrorBoundary>
            </div>
          )}

          {activeTab === 'settings' && (
            <TabErrorBoundary>
              <SettingsView
                api={api}
                settings={workspace.settings}
                dataDir={workspace.dataDir}
                onSettingsSaved={handleSettingsSaved}
                onQuickAppearanceChange={handleQuickAppearanceChange}
                onNotify={(msg, lvl) => notify(msg, lvl)}
              />
            </TabErrorBoundary>
          )}
    </>
  );
}
