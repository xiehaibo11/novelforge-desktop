// 作品设定对话偏好切换、内联保存自定义技能与提案落盘子动作 Hook。
import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { DEFAULT_SKILL_SETTINGS } from '@shared/constants';
import type { DesktopApi } from '@shared/ipc';
import { normalizeDraftAppSettings } from '@shared/settingsNormalizer';
import type {
  AppSettings,
  CustomWriterSkill,
  DerivativeSubMode,
  NovelProject,
  ProjectChatPrefsPatch,
  ProjectChatSession,
  ProjectCreationMode,
  ProjectSettingProposal,
  TitleUniquenessReport,
  WorkspaceState,
} from '@shared/types';
import type { ProjectDraft } from './useProjectDraft';

export interface UseProjectChatActionsParams {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly settings: AppSettings;
  readonly draft: ProjectDraft;
  readonly session: ProjectChatSession | null;
  readonly setSession: Dispatch<SetStateAction<ProjectChatSession | null>>;
  readonly isMountedRef: MutableRefObject<boolean>;
  readonly activeProjectIdRef: MutableRefObject<string>;
  readonly setApplyingProposal: Dispatch<SetStateAction<boolean>>;
  readonly setProjectTitleReport: Dispatch<SetStateAction<TitleUniquenessReport | null>>;
  readonly onProjectUpdated: (project: NovelProject) => void;
  readonly onSettingsSaved?: (settings: AppSettings) => void;
  readonly onWorkspaceReplaced?: (workspace: WorkspaceState, jumpToWriter?: boolean) => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export interface ProjectChatSubActions {
  readonly handleSetCreationMode: (mode: ProjectCreationMode) => Promise<void>;
  readonly handleSetDerivativeSubMode: (subMode: DerivativeSubMode) => Promise<void>;
  readonly handleToggleReferenceBook: (bookId: string) => Promise<void>;
  readonly handleSetReferenceSnippet: (snippet: string) => void;
  readonly handleBlurReferenceSnippet: () => Promise<void>;
  readonly handleTogglePinnedSkill: (skillId: string) => Promise<void>;
  readonly handleCreateAndPinCustomSkill: (skill: CustomWriterSkill) => Promise<void>;
  readonly handlePickTitleCandidate: (title: string, report?: TitleUniquenessReport) => void;
  readonly handleFillDraftFromProposal: (proposal: ProjectSettingProposal) => void;
  readonly handleCommitProposal: (
    proposal: ProjectSettingProposal,
    action: 'apply-current' | 'create-new',
    jumpToWriter?: boolean,
  ) => Promise<void>;
}

export function useProjectChatActions({
  api,
  project,
  settings,
  draft,
  session,
  setSession,
  isMountedRef,
  activeProjectIdRef,
  setApplyingProposal,
  setProjectTitleReport,
  onProjectUpdated,
  onSettingsSaved,
  onWorkspaceReplaced,
  onNotify,
}: UseProjectChatActionsParams): ProjectChatSubActions {
  const updatePrefs = useCallback(
    async (patch: ProjectChatPrefsPatch): Promise<void> => {
      const originId = project.id;
      const snapshot = session;
      setSession((prev) => (prev ? { ...prev, ...patch } : prev));
      try {
        const res = await api.updateProjectChatPrefs(originId, patch);
        if (!isMountedRef.current || activeProjectIdRef.current !== originId) return;
        if (res.ok) {
          setSession(res.data);
        } else {
          setSession(snapshot);
          onNotify(`更新对话偏好失败：${res.error.message}`, 'error');
        }
      } catch (err: unknown) {
        if (!isMountedRef.current || activeProjectIdRef.current !== originId) return;
        setSession(snapshot);
        onNotify(`更新对话偏好异常：${err instanceof Error ? err.message : '未知错误'}`, 'error');
      }
    },
    [activeProjectIdRef, api, isMountedRef, onNotify, project.id, session, setSession],
  );

  const handleCreateAndPinCustomSkill = useCallback(
    async (skill: CustomWriterSkill): Promise<void> => {
      const prevSkills = settings.skills ?? DEFAULT_SKILL_SETTINGS;
      const nextSettings: AppSettings = normalizeDraftAppSettings({
        ...settings,
        skills: {
          ...prevSkills,
          customSkills: [skill, ...prevSkills.customSkills.filter((s) => s.id !== skill.id)],
        },
      });
      const res = await api.saveSettings(nextSettings);
      if (!isMountedRef.current) return;
      if (res.ok) {
        onSettingsSaved?.(res.data);
        const prevPinned = session?.pinnedSkillIds ?? [];
        const nextPinned = prevPinned.includes(skill.id) ? prevPinned : [...prevPinned, skill.id];
        await updatePrefs({ pinnedSkillIds: nextPinned });
        onNotify(`已保存自定义技能「${skill.title}」到设置并挂载到当前对话！`, 'success');
      } else {
        onNotify(`保存技能失败：${res.error.message}`, 'error');
      }
    },
    [api, isMountedRef, onNotify, onSettingsSaved, session?.pinnedSkillIds, settings, updatePrefs],
  );

  const handlePickTitleCandidate = useCallback(
    (title: string, report?: TitleUniquenessReport): void => {
      draft.setTitle(title);
      setProjectTitleReport(report ?? null);
      onNotify(`已将书名 ${title} 填入左侧作品卡：可点「生成完整作品立项卡」或右上角「保存并去写书」`, 'success');
    },
    [draft, onNotify, setProjectTitleReport],
  );

  const handleFillDraftFromProposal = useCallback(
    (proposal: ProjectSettingProposal): void => {
      draft.setTitle(proposal.title);
      draft.setSubtitle(proposal.subtitle);
      draft.setTargetPlatform(proposal.targetPlatform);
      draft.setStyles([...proposal.styles]);
      draft.setPremise(proposal.premise);
      draft.setGoldenFinger(proposal.goldenFinger);
      setProjectTitleReport(null);
      onNotify('已将 AI 设定提案同步至左侧项目卡预览（可继续微调后保存）', 'info');
    },
    [draft, onNotify, setProjectTitleReport],
  );

  const handleCommitProposal = useCallback(
    async (
      proposal: ProjectSettingProposal,
      action: 'apply-current' | 'create-new',
      jumpToWriter = false,
    ): Promise<void> => {
      const originId = project.id;
      setApplyingProposal(true);
      try {
        const res = await api.applyProjectProposal({ projectId: originId, action, proposal });
        if (!isMountedRef.current || activeProjectIdRef.current !== originId) return;
        if (res.ok) {
          if (onWorkspaceReplaced) {
            onWorkspaceReplaced(res.data, jumpToWriter);
          } else {
            onProjectUpdated(res.data.project);
          }
          onNotify(
            action === 'create-new'
              ? `已新建独立作品 ${res.data.project.title} 并初始化角色卡与黄金三章细纲！`
              : `已更新当前作品 ${res.data.project.title} 设定！`,
            'success',
          );
        } else {
          onNotify(`应用立项提案失败：${res.error.message}`, 'error');
        }
      } catch (err: unknown) {
        if (isMountedRef.current && activeProjectIdRef.current === originId) {
          onNotify(`应用立项提案异常：${err instanceof Error ? err.message : '未知错误'}`, 'error');
        }
      } finally {
        if (isMountedRef.current) setApplyingProposal(false);
      }
    },
    [activeProjectIdRef, api, isMountedRef, onNotify, onProjectUpdated, onWorkspaceReplaced, project.id, setApplyingProposal],
  );

  return {
    handleSetCreationMode: (mode) => updatePrefs({ creationMode: mode }),
    handleSetDerivativeSubMode: (subMode) => updatePrefs({ derivativeSubMode: subMode }),
    handleToggleReferenceBook: (bookId) => {
      const prev = session?.referenceBookIds ?? [];
      const next = prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [...prev, bookId];
      return updatePrefs({ referenceBookIds: next });
    },
    handleSetReferenceSnippet: (snippet) =>
      setSession((prev) => (prev ? { ...prev, referenceSnippet: snippet } : prev)),
    handleBlurReferenceSnippet: () =>
      updatePrefs({ referenceSnippet: session?.referenceSnippet ?? '' }),
    handleTogglePinnedSkill: (skillId) => {
      const prev = session?.pinnedSkillIds ?? [];
      const next = prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId];
      return updatePrefs({ pinnedSkillIds: next });
    },
    handleCreateAndPinCustomSkill,
    handlePickTitleCandidate,
    handleFillDraftFromProposal,
    handleCommitProposal,
  };
}
