import { useState } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { FusionBlueprint, NovelProject } from '@shared/types';
import { formatBlueprintMarkdown } from './blueprintFormat';

export interface BlueprintExportState {
  readonly exportingMd: boolean;
  readonly handleExportBlueprint: (bp: FusionBlueprint) => Promise<void>;
  readonly copiedOpening: boolean;
  readonly handleCopyOpening: (text: string) => Promise<void>;
}

interface UseBlueprintExportParams {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
  readonly isMountedRef: { current: boolean };
}

export function useBlueprintExport({
  api,
  project,
  onNotify,
  isMountedRef,
}: UseBlueprintExportParams): BlueprintExportState {
  const [exportingMd, setExportingMd] = useState<boolean>(false);
  const [copiedOpening, setCopiedOpening] = useState<boolean>(false);

  async function handleExportBlueprint(bp: FusionBlueprint): Promise<void> {
    setExportingMd(true);
    try {
      const cleanName = project.title.replace(/[《》\\/:*?"<>|]/g, '').trim() || '融书蓝图';
      const res = await api.exportTextFile({
        defaultFileName: `${cleanName}-融书蓝图.md`,
        content: formatBlueprintMarkdown(bp, project.title),
        extension: 'md',
      });
      if (!isMountedRef.current) {
        return;
      }
      if (!res.ok) {
        onNotify(`导出蓝图失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(`蓝图已导出：${res.data.savedPath}`, 'success');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '导出蓝图异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setExportingMd(false);
      }
    }
  }

  async function handleCopyOpening(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      if (!isMountedRef.current) {
        return;
      }
      setCopiedOpening(true);
      onNotify('已复制试写开篇到剪贴板', 'info');
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedOpening(false);
        }
      }, 1500);
    } catch {
      onNotify('复制剪贴板失败', 'error');
    }
  }

  return { exportingMd, handleExportBlueprint, copiedOpening, handleCopyOpening };
}
