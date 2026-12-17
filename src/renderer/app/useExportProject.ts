import { useState } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { AppNotify } from './appTypes';
import type { AppSession } from './useAppSession';
import { formatWorkspaceExportMarkdown } from './workspaceExport';

export interface ExportProjectController {
  readonly exportingProject: boolean;
  readonly handleExportWholeProject: () => Promise<void>;
}

export function useExportProject(api: DesktopApi, session: AppSession, notify: AppNotify): ExportProjectController {
  const [exportingProject, setExportingProject] = useState<boolean>(false);
  const { isMountedRef, workspace } = session;
  async function handleExportWholeProject(): Promise<void> {
    if (!workspace) {
      return;
    }
    setExportingProject(true);
    try {
      const safeName =
        workspace.project.title.replace(/[《》\\/:*?"<>|]/g, '').trim() || '穿书热更项目';
      const res = await api.exportTextFile({
        defaultFileName: `${safeName}-完整项目档案.md`,
        content: formatWorkspaceExportMarkdown(workspace),
        extension: 'md',
      });
      if (!isMountedRef.current) {
        return;
      }
      if (!res.ok) {
        notify(`导出项目失败：${res.error.message}`, 'error');
      } else if (res.data) {
        notify(`项目档案已导出：${res.data.savedPath}`, 'success');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      notify(err instanceof Error ? err.message : '导出项目异常', 'error');
    } finally {
      if (isMountedRef.current) {
        setExportingProject(false);
      }
    }
  }
  return { exportingProject, handleExportWholeProject };
}
