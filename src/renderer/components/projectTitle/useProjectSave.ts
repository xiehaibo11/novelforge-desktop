import { useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { NovelProject } from '@shared/types';
import { deepCheckTitle } from '@renderer/hooks/deepTitleCheck';
import { formatProjectMarkdown } from './formatters';
import type { ProjectDraft } from './useProjectDraft';

export interface ProjectSave {
  readonly saving: boolean;
  readonly exporting: boolean;
  readonly handleSaveProject: (event?: FormEvent) => Promise<boolean>;
  readonly handleExportMarkdown: () => Promise<void>;
}

interface UseProjectSaveParams {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly draft: ProjectDraft;
  readonly isMountedRef: RefObject<boolean>;
  /** 当前作品 id（渲染时同步），用来判断保存期间是否已切书 */
  readonly projectIdRef: RefObject<string>;
  readonly onProjectUpdated: (project: NovelProject) => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export function useProjectSave({
  api,
  project,
  draft,
  isMountedRef,
  projectIdRef,
  onProjectUpdated,
  onNotify,
}: UseProjectSaveParams): ProjectSave {
  const { title, subtitle, targetPlatform, styles, premise, goldenFinger } = draft;
  const [saving, setSaving] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);

  async function handleSaveProject(event?: FormEvent): Promise<boolean> {
    if (event) {
      event.preventDefault();
    }
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      onNotify('项目书名不能为空', 'error');
      return false;
    }

    const originProjectId = project.id;
    setSaving(true);
    try {
      // 改了书名就必须先过全网深度查重（番茄必过，其他站点没查到只提醒），和立项同一套规则
      let titleNote: string | null = null;
      if (cleanTitle !== project.title.trim()) {
        const verdict = await deepCheckTitle(api, cleanTitle);
        if (!isMountedRef.current) return false;
        if (verdict.blocked) {
          onNotify(`新书名未通过全网深度查重：${verdict.blocked}，设定没有保存`, 'error');
          return false;
        }
        titleNote = verdict.note;
      }
      const res = await api.updateProject(
        {
          title: cleanTitle,
          subtitle: subtitle.trim(),
          targetPlatform,
          styles,
          premise: premise.trim(),
          goldenFinger: goldenFinger.trim(),
        },
        originProjectId,
      );
      if (!isMountedRef.current) {
        return false;
      }
      if (res.ok && projectIdRef.current !== originProjectId) {
        // 保存已落到原作品，不能用它覆盖当前作品
        onNotify('已切换作品，设定仅保存到原作品', 'info');
        return false;
      } else if (res.ok) {
        onProjectUpdated(res.data);
        onNotify(titleNote ? `作品设定已保存（${titleNote}）` : '作品设定已保存到本地工作区', 'success');
        return true;
      } else {
        onNotify(`保存失败：${res.error.message}`, 'error');
        return false;
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return false;
      }
      const message = err instanceof Error ? err.message : '保存项目时发生未知异常';
      onNotify(message, 'error');
      return false;
    } finally {
      if (isMountedRef.current) {
        setSaving(false);
      }
    }
  }

  async function handleExportMarkdown(): Promise<void> {
    setExporting(true);
    try {
      const currentSnapshot: NovelProject = {
        ...project,
        title: title.trim() || project.title,
        subtitle: subtitle.trim(),
        targetPlatform,
        styles,
        premise: premise.trim(),
        goldenFinger: goldenFinger.trim(),
      };
      const safeFileBase = currentSnapshot.title.replace(/[《》\\/:*?"<>|]/g, '').trim() || '项目设定';
      const res = await api.exportTextFile({
        defaultFileName: `${safeFileBase}-项目设定.md`,
        content: formatProjectMarkdown(currentSnapshot),
        extension: 'md',
      });
      if (!isMountedRef.current) {
        return;
      }
      if (!res.ok) {
        onNotify(`导出失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(`已导出 Markdown：${res.data.savedPath}`, 'success');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '导出 Markdown 异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setExporting(false);
      }
    }
  }

  return { saving, exporting, handleSaveProject, handleExportMarkdown };
}
