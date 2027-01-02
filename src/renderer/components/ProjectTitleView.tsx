import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { DEFAULT_SETTINGS } from '@shared/constants';
import type { DesktopApi } from '@shared/ipc';
import type {
  AppSettings,
  DeconstructedBook,
  FusionBlueprint,
  NovelProject,
  WorkspaceState,
  WritingWeightConfig,
} from '@shared/types';
import { ProjectAiChatPane } from './projectTitle/ProjectAiChatPane';
import { ProjectCardForm } from './projectTitle/ProjectCardForm';
import { ProjectTitleHeader } from './projectTitle/ProjectTitleHeader';
import { useMountedRef } from './projectTitle/useMountedRef';
import { useProjectChat } from './projectTitle/useProjectChat';
import { useProjectDraft } from './projectTitle/useProjectDraft';
import { useProjectSave } from './projectTitle/useProjectSave';
import { useTitleChecks } from './projectTitle/useTitleChecks';

export interface ProjectTitleViewProps {
  api: DesktopApi;
  project: NovelProject;
  settings?: AppSettings;
  deconstructedBooks?: readonly DeconstructedBook[];
  hasWrittenChapters?: boolean;
  currentChapterNo?: number;
  resetVersion?: number;
  /** 最新一次融书蓝图（有则提示去融书台挑书名） */
  latestBlueprint?: FusionBlueprint;
  onProjectUpdated: (project: NovelProject) => void;
  onSettingsSaved?: (settings: AppSettings) => void;
  onWorkspaceReplaced?: (workspace: WorkspaceState, jumpToWriter?: boolean) => void;
  onJumpToWriter?: () => void;
  onJumpToFusion: () => void;
  onJumpToSettings?: () => void;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export function ProjectTitleView({
  api,
  project,
  settings = DEFAULT_SETTINGS,
  deconstructedBooks = [],
  hasWrittenChapters = false,
  currentChapterNo = 1,
  resetVersion = 0,
  onProjectUpdated,
  onSettingsSaved,
  onWorkspaceReplaced,
  onJumpToWriter,
  onJumpToFusion,
  onJumpToSettings,
  onNotify,
}: ProjectTitleViewProps): ReactElement {
  const isMountedRef = useMountedRef();
  const [cardCollapsed, setCardCollapsed] = useState<boolean>(false);
  const projectIdRef = useRef<string>(project.id);
  projectIdRef.current = project.id;

  /** 标签一点就存：要另外点「保存」时，作者以为勾上了，写章却没用上 */
  async function saveStyles(styles: string[]): Promise<void> {
    const res = await api.updateProject({ styles }, project.id);
    if (!isMountedRef.current) return;
    if (!res.ok) onNotify(`风格标签没存上：${res.error.message}`, 'error');
    else if (projectIdRef.current === res.data.id) onProjectUpdated(res.data);
  }

  async function saveWritingWeights(next: WritingWeightConfig | undefined, doneMessage: string): Promise<void> {
    const res = await api.updateProject({ writingWeights: next ?? null }, project.id);
    if (!isMountedRef.current) return;
    if (!res.ok) onNotify(`保存写作权重失败：${res.error.message}`, 'error');
    else if (projectIdRef.current === res.data.id) {
      onProjectUpdated(res.data);
      onNotify(doneMessage, 'success');
    }
  }

  const draft = useProjectDraft(project, resetVersion, (styles) => void saveStyles(styles));
  const checks = useTitleChecks({ api, draft, isMountedRef, onNotify });
  const save = useProjectSave({
    api,
    project,
    draft,
    isMountedRef,
    projectIdRef,
    onProjectUpdated,
    onNotify,
  });
  const chat = useProjectChat({
    api,
    project,
    settings,
    draft,
    isMountedRef,
    setProjectTitleReport: checks.setProjectTitleReport,
    onProjectUpdated,
    onSettingsSaved,
    onWorkspaceReplaced,
    onNotify,
  });

  useEffect(() => {
    checks.setProjectTitleReport(null);
    draft.setCustomStyleInput('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, resetVersion]);

  return (
    <div className="p-6 max-w-[1520px] mx-auto space-y-5">
      <ProjectTitleHeader
        project={project}
        isDirty={draft.isDirty}
        saving={save.saving}
        exporting={save.exporting}
        cardCollapsed={cardCollapsed}
        onToggleCardCollapsed={() => setCardCollapsed((v) => !v)}
        onJumpToWriter={onJumpToWriter}
        handleSaveProject={save.handleSaveProject}
        handleExportMarkdown={save.handleExportMarkdown}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {!cardCollapsed && (
          <ProjectCardForm
            draft={draft}
            currentChapterNo={currentChapterNo}
            writingWeights={project.writingWeights}
            onSaveWritingWeights={(next, msg) => void saveWritingWeights(next, msg)}
            projectTitleReport={checks.projectTitleReport}
            checkingProjectTitle={checks.checkingProjectTitle}
            setProjectTitleReport={checks.setProjectTitleReport}
            handleCheckProjectTitle={checks.handleCheckProjectTitle}
            handleSaveProject={save.handleSaveProject}
          />
        )}

        <div className={cardCollapsed ? 'xl:col-span-12' : 'xl:col-span-7 xl:relative min-h-[600px]'}>
          <ProjectAiChatPane
            chat={chat}
            stretchToSibling={!cardCollapsed}
            selectedTitle={draft.title}
            skillSettings={settings.skills}
            deconstructedBooks={deconstructedBooks}
            hasWrittenChapters={hasWrittenChapters}
            onJumpToFusion={onJumpToFusion}
            onJumpToSettings={onJumpToSettings}
            onNotify={onNotify}
          />
        </div>
      </div>
    </div>
  );
}
