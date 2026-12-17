import { useCallback, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { CreateProjectRequest, LaunchFromBlueprintRequest, WorkspaceState } from '@shared/types';
import type { AppNotify, NavTab } from './appTypes';
import type { AppSession } from './useAppSession';

export interface ProjectActions {
  readonly newProjectTitle: string;
  readonly setNewProjectTitle: Dispatch<SetStateAction<string>>;
  readonly switchingProject: boolean;
  readonly handleCreateProject: (req: CreateProjectRequest, jumpTab?: NavTab) => Promise<void>;
  readonly handleSwitchProject: (projectId: string) => Promise<void>;
  readonly handleDeleteProject: (projectId: string) => Promise<void>;
  readonly handleLaunchFromBlueprint: (req: LaunchFromBlueprintRequest, autoStartWrite: boolean) => Promise<void>;
  readonly handleResetProjectMemory: () => Promise<void>;
}

export function useProjectActions(
  api: DesktopApi,
  session: AppSession,
  notify: AppNotify,
  applyNewWorkspaceSnapshot: (next: WorkspaceState) => void,
): ProjectActions {
  const [newProjectTitle, setNewProjectTitle] = useState<string>('');
  const [switchingProject, setSwitchingProject] = useState<boolean>(false);
  const { isMountedRef, workspace, setWorkspace, setActiveTab, writerBgStatus, setDeAiEditorText,
    setActiveChapterId, setLinkedDeAiChapterId, setPreferredTargetWords, setAutoWriteChapterId,
    setProjectMenuOpen } = session;
  const writerBusy = writerBgStatus?.active === true;
  const handleCreateProject = useCallback(
    async (req: CreateProjectRequest, jumpTab?: NavTab): Promise<void> => {
      if (writerBusy) {
        notify('当前有章节正在后台四幕生成，请等待完成后再新建作品', 'info');
        return;
      }
      setSwitchingProject(true);
      try {
        const res = await api.createProject(req);
        if (!isMountedRef.current) return;
        if (res.ok) {
          applyNewWorkspaceSnapshot(res.data);
          setNewProjectTitle('');
          if (jumpTab) {
            setActiveTab(jumpTab);
          }
          notify(`已创建并切换至新作品：${res.data.project.title}`, 'success');
        } else {
          notify(`新建作品失败：${res.error.message}`, 'error');
        }
      } finally {
        if (isMountedRef.current) {
          setSwitchingProject(false);
        }
      }
    },
    [api, applyNewWorkspaceSnapshot, notify, writerBusy],
  );
  const handleSwitchProject = useCallback(
    async (projectId: string): Promise<void> => {
      if (workspace?.project.id === projectId) {
        setProjectMenuOpen(false);
        return;
      }
      if (writerBusy) {
        notify('当前有章节正在后台四幕生成，请等待完成后再切换作品', 'info');
        return;
      }
      setSwitchingProject(true);
      try {
        const res = await api.switchProject(projectId);
        if (!isMountedRef.current) return;
        if (res.ok) {
          applyNewWorkspaceSnapshot(res.data);
          notify(`已切换至作品：${res.data.project.title}`, 'info');
        } else {
          notify(`切换作品失败：${res.error.message}`, 'error');
        }
      } finally {
        if (isMountedRef.current) {
          setSwitchingProject(false);
        }
      }
    },
    [api, applyNewWorkspaceSnapshot, notify, workspace?.project.id, writerBusy],
  );
  const handleDeleteProject = useCallback(
    async (projectId: string): Promise<void> => {
      if (writerBusy) {
        notify('当前有章节正在后台四幕生成，请等待完成后再删除作品', 'info');
        return;
      }
      // 删的不是当前书时，当前书视图保持不变，只刷新作品列表（避免未保存内容被重置）
      const isCurrent = workspace?.project.id === projectId;
      setSwitchingProject(true);
      try {
        const res = await api.deleteProject(projectId);
        if (!isMountedRef.current) return;
        if (res.ok) {
          if (isCurrent) {
            applyNewWorkspaceSnapshot(res.data);
          } else {
            setWorkspace((prev) => (prev ? { ...prev, projects: res.data.projects } : prev));
          }
          notify('已删除该作品工程', 'info');
        } else {
          notify(`删除失败：${res.error.message}`, 'error');
        }
      } finally {
        if (isMountedRef.current) {
          setSwitchingProject(false);
        }
      }
    },
    [api, applyNewWorkspaceSnapshot, notify, setWorkspace, workspace?.project.id, writerBusy],
  );
  const handleLaunchFromBlueprint = useCallback(
    async (req: LaunchFromBlueprintRequest, autoStartWrite: boolean): Promise<void> => {
      if (writerBgStatus?.active) {
        notify('当前有章节正在后台四幕生成，请等待完成后再切换或覆盖书库', 'info');
        return;
      }
      const prevChapterIds = new Set(workspace?.chapters.map((c) => c.id) ?? []);
      setSwitchingProject(true);
      try {
        const res = await api.launchFromBlueprint(req);
        if (!isMountedRef.current) return;
        if (res.ok) {
          applyNewWorkspaceSnapshot(res.data);
          const targetWords = req.targetChapterWords ?? 4000;
          setPreferredTargetWords(targetWords);
          const startNo = req.startChapterNo ?? 1;
          const isAppendLaunch = req.mode === 'apply-current' && req.chapterMergeMode === 'append';
          const newlyAdded = isAppendLaunch
            ? res.data.chapters.filter((c) => !prevChapterIds.has(c.id))
            : [];
          // 平台规范：第 1 章开篇必须先写，第 1 章还空着就一律从第 1 章开写
          const chapterOne = res.data.chapters.find((c) => c.chapterNo === 1);
          const mustWriteChapterOne = chapterOne !== undefined && chapterOne.content.trim().length === 0;
          const targetChapter = mustWriteChapterOne
            ? chapterOne
            : (newlyAdded.length > 0
                ? newlyAdded[Math.min(Math.max(0, startNo - 1), newlyAdded.length - 1)]
                : res.data.chapters.find((c) => c.chapterNo === startNo)) ?? res.data.chapters[0];
          if (targetChapter) {
            setActiveChapterId(targetChapter.id);
            setLinkedDeAiChapterId(targetChapter.id);
            setDeAiEditorText(targetChapter.content || res.data.project.draftText || '');
            if (autoStartWrite || mustWriteChapterOne) {
              setAutoWriteChapterId(targetChapter.id);
            }
          }
          setActiveTab('writer');
          const cleanModeHint =
            req.mode === 'new-project'
              ? '已新建独立书库'
              : req.chapterMergeMode === 'append'
                ? '已追加新蓝图章节'
                : '已清空旧书记忆并写入新蓝图';
          notify(
            `${cleanModeHint}《${res.data.project.title.replace(/^《|》$/g, '')}》，同步 ${res.data.chapters.length} 章细纲与 ${res.data.characters.length} 张角色卡（${targetWords} 字/章）！`,
            'success',
          );
        } else {
          notify(`蓝图立项开写失败：${res.error.message}`, 'error');
        }
      } finally {
        if (isMountedRef.current) {
          setSwitchingProject(false);
        }
      }
    },
    [api, applyNewWorkspaceSnapshot, notify, workspace?.chapters, writerBgStatus?.active],
  );
  const handleResetProjectMemory = useCallback(async (): Promise<void> => {
    if (!workspace) return;
    if (writerBgStatus?.active) {
      notify('当前有章节正在后台生成，请等待完成后再清空记忆', 'info');
      return;
    }
    const res = await api.resetProjectMemory(workspace.project.id);
    if (!isMountedRef.current) return;
    if (res.ok) {
      applyNewWorkspaceSnapshot(res.data);
      notify('已彻底清空本书全部记忆（章节、角色、伏笔、账本、短剧与旧设定已归零）', 'success');
    } else {
      notify(`清空本书记忆失败：${res.error.message}`, 'error');
    }
  }, [api, applyNewWorkspaceSnapshot, notify, workspace, writerBgStatus?.active]);
  return {
    newProjectTitle,
    setNewProjectTitle,
    switchingProject,
    handleCreateProject,
    handleSwitchProject,
    handleDeleteProject,
    handleLaunchFromBlueprint,
    handleResetProjectMemory,
  };
}
