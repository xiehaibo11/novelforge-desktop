import { lazy } from 'react';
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
import { TabErrorBoundary } from './TabErrorBoundary';
import type { AppSession } from './useAppSession';

const DeAiLabView = lazy(async () => ({
  default: (await import('../components/DeAiLabView')).DeAiLabView,
}));
const FanqieRadarView = lazy(async () => ({
  default: (await import('../components/FanqieRadarView')).FanqieRadarView,
}));
const FusionStudioView = lazy(async () => ({
  default: (await import('../components/FusionStudioView')).FusionStudioView,
}));
const ProjectTitleView = lazy(async () => ({
  default: (await import('../components/ProjectTitleView')).ProjectTitleView,
}));
const PublishCenterView = lazy(async () => ({
  default: (await import('../components/PublishCenterView')).PublishCenterView,
}));
const SettingsView = lazy(async () => ({
  default: (await import('../components/SettingsView')).SettingsView,
}));
const VideoDramaStudioView = lazy(async () => ({
  default: (await import('../components/VideoDramaStudioView')).VideoDramaStudioView,
}));
const WriterStudioView = lazy(async () => ({
  default: (await import('../components/WriterStudioView')).WriterStudioView,
}));

export interface TabActions {
  readonly handleProjectUpdated: (updated: NovelProject) => void;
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
  readonly handleChaptersSaved: (nextChapters: ChapterItem[]) => void;
  readonly handleCharactersSaved: (nextCharacters: CharacterCard[]) => void;
  readonly handleForeshadowsSaved: (nextForeshadows: ForeshadowItem[]) => void;
  readonly handleStoryLedgerSaved: (nextLedger: StoryLedger) => void;
  readonly handleSendChapterToDeAi: (chapter: ChapterItem) => void;
  readonly handleDramaEpisodesUpdated: (nextEpisodes: DramaEpisode[]) => void;
  readonly handleSettingsSaved: (nextSettings: AppSettings) => void;
  readonly handleWriteBackToChapter: (chapterId: string, content: string, aiScore?: number) => Promise<void>;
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
  const { activeTab, setActiveTab, visitedTabs, setWriterBgStatus, setVideoBgStatus,
    publishInitialSubTab, setPublishInitialSubTab, videoInitialChapterId,
    setVideoInitialChapterId, workspaceResetVersion, titleIdeas, setTitleIdeas,
    hasGeneratedTitles, setHasGeneratedTitles, fanqieResponse, setFanqieResponse,
    fanqieBatchResponse, setFanqieBatchResponse, deAiEditorText, setDeAiEditorText,
    activeChapterId, setActiveChapterId, linkedDeAiChapterId, setLinkedDeAiChapterId,
    preselectedFusionIds, setPreselectedFusionIds, preferredTargetWords, autoWriteChapterId,
    setAutoWriteChapterId, projectMenuOpen, themeMenuOpen } = session;
  const { handleProjectUpdated, handleApplyProjectTitle, handleCreateProject,
    handleBookDeconstructed, handleRemoveDeconstructedBook, handleClearDeconstructedBooks,
    handleBlueprintGenerated, handleRemoveFusionBlueprint, handleClearFusionHistory,
    handleLaunchFromBlueprint, handleSendToDeAi, handleResetProjectMemory, handleChaptersSaved,
    handleCharactersSaved, handleForeshadowsSaved, handleStoryLedgerSaved,
    handleSendChapterToDeAi, handleDramaEpisodesUpdated, handleSettingsSaved,
    handleWriteBackToChapter, handleQuickAppearanceChange } = actions;
  return (
    <>
          {activeTab === 'project' && (
            <TabErrorBoundary>
              <ProjectTitleView
                api={api}
                project={workspace.project}
                hasLlmConfigured={hasLlmConfigured}
                resetVersion={workspaceResetVersion}
                titleIdeas={titleIdeas}
                hasGeneratedTitles={hasGeneratedTitles}
                onProjectUpdated={handleProjectUpdated}
                onApplyTitle={handleApplyProjectTitle}
                onTitleIdeasChange={(ideas, generated) => {
                  setTitleIdeas(ideas);
                  setHasGeneratedTitles(generated);
                }}
                onNotify={(msg, lvl) => notify(msg, lvl)}
              />
            </TabErrorBoundary>
          )}

          {activeTab === 'fanqie' && (
            <TabErrorBoundary>
              <FanqieRadarView
                api={api}
                deconstructedBooks={workspace.deconstructedBooks}
                hasLlmConfigured={hasLlmConfigured}
                cachedResponse={fanqieResponse}
                cachedBatchResponse={fanqieBatchResponse}
                onResponseChange={setFanqieResponse}
                onBatchResponseChange={setFanqieBatchResponse}
                onBookDeconstructed={handleBookDeconstructed}
                onCreateProjectFromTrend={(req) => handleCreateProject(req, 'project')}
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
                  hasWrittenChapters={workspace.chapters.some((ch) => ch.content.trim().length > 0)}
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
                  onGeneratingStateChange={setWriterBgStatus}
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
                  hasLlmConfigured={hasLlmConfigured}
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
                <DeAiLabView
                  api={api}
                  project={workspace.project}
                  chapters={workspace.chapters}
                  linkedChapterId={linkedDeAiChapterId}
                  hasLlmConfigured={hasLlmConfigured}
                  resetVersion={workspaceResetVersion}
                  editorText={deAiEditorText}
                  onEditorTextChange={setDeAiEditorText}
                  onSelectLinkedChapter={setLinkedDeAiChapterId}
                  onWriteBackToChapter={handleWriteBackToChapter}
                  onProjectDraftSynced={handleProjectUpdated}
                  onNotify={(msg, lvl) => notify(msg, lvl)}
                />
              </TabErrorBoundary>
            </div>
          )}

          {activeTab === 'publish' && (
            <TabErrorBoundary>
              <PublishCenterView
                api={api}
                project={workspace.project}
                chapters={workspace.chapters}
                settings={workspace.settings}
                suppressNativeView={projectMenuOpen || themeMenuOpen}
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
