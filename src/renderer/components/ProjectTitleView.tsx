import { useEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { NovelProject, TitleIdea } from '@shared/types';
import { ProjectCardForm } from './projectTitle/ProjectCardForm';
import { ProjectTitleHeader } from './projectTitle/ProjectTitleHeader';
import { TitleWorkshopPanel } from './projectTitle/TitleWorkshopPanel';
import { DEFAULT_KEYWORDS } from './projectTitle/constants';
import { useMountedRef } from './projectTitle/useMountedRef';
import { useProjectDraft } from './projectTitle/useProjectDraft';
import { useProjectSave } from './projectTitle/useProjectSave';
import { useTitleChecks } from './projectTitle/useTitleChecks';
import { useTitleGeneration } from './projectTitle/useTitleGeneration';
export interface ProjectTitleViewProps {
  api: DesktopApi;
  project: NovelProject;
  hasLlmConfigured: boolean;
  resetVersion?: number;
  titleIdeas: TitleIdea[];
  hasGeneratedTitles: boolean;
  onProjectUpdated: (project: NovelProject) => void;
  onApplyTitle: (title: string) => Promise<void>;
  onTitleIdeasChange: (ideas: TitleIdea[], generated: boolean) => void;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export function ProjectTitleView({
  api,
  project,
  hasLlmConfigured,
  resetVersion = 0,
  titleIdeas,
  hasGeneratedTitles,
  onProjectUpdated,
  onApplyTitle,
  onTitleIdeasChange,
  onNotify,
}: ProjectTitleViewProps): ReactElement {
  const isMountedRef = useMountedRef();
  // 异步回调用：发起时的作品 id 与当前作品不一致则丢弃结果
  const projectIdRef = useRef<string>(project.id);
  projectIdRef.current = project.id;
  const draft = useProjectDraft(project, resetVersion);
  const checks = useTitleChecks({
    api,
    draft,
    titleIdeas,
    hasGeneratedTitles,
    isMountedRef,
    onTitleIdeasChange,
    onNotify,
  });
  const save = useProjectSave({
    api,
    project,
    draft,
    titleIdeas,
    isMountedRef,
    projectIdRef,
    onProjectUpdated,
    onNotify,
  });
  const generation = useTitleGeneration({
    api,
    project,
    draft,
    isMountedRef,
    projectIdRef,
    onApplyTitle,
    onTitleIdeasChange,
    onNotify,
    runBatchCheckOnIdeas: checks.runBatchCheckOnIdeas,
  });

  // 切换作品或用新融书蓝图覆盖立项时，清空旧书查重报告与关键词缓存，绝不让旧书/程序员默认词混入新作
  useEffect(() => {
    checks.setProjectTitleReport(null);
    checks.setTitleReports({});
    generation.setGenerateError(null);
    generation.setKeywordInput('');
    draft.setCustomStyleInput('');
    generation.setKeywords(
      project.id === 'proj-default-coder-isekai'
        ? [...DEFAULT_KEYWORDS]
        : project.styles.slice(0, 4),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, resetVersion]);

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      {/* Page Header */}
      <ProjectTitleHeader
        project={project}
        isDirty={draft.isDirty}
        saving={save.saving}
        exporting={save.exporting}
        handleSaveProject={save.handleSaveProject}
        handleExportMarkdown={save.handleExportMarkdown}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Editable Project Card */}
        <ProjectCardForm
          draft={draft}
          projectTitleReport={checks.projectTitleReport}
          checkingProjectTitle={checks.checkingProjectTitle}
          setProjectTitleReport={checks.setProjectTitleReport}
          handleCheckProjectTitle={checks.handleCheckProjectTitle}
          handleSaveProject={save.handleSaveProject}
        />

        {/* Right: Viral Title Workshop */}
        <TitleWorkshopPanel
          project={project}
          hasLlmConfigured={hasLlmConfigured}
          titleIdeas={titleIdeas}
          hasGeneratedTitles={hasGeneratedTitles}
          checks={checks}
          generation={generation}
        />
      </div>
    </div>
  );
}
