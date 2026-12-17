import { useState } from 'react';
import type { RefObject } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { SettingsNotify } from './settingsTypes';

export interface DataDirController {
  readonly openingDir: boolean;
  readonly copiedPath: boolean;
  readonly handleOpenDataDir: () => Promise<void>;
  readonly handleCopyDataDir: () => Promise<void>;
}

export function useDataDirActions(
  api: DesktopApi,
  isMountedRef: RefObject<boolean>,
  dataDir: string,
  onNotify: SettingsNotify,
): DataDirController {
  const [openingDir, setOpeningDir] = useState<boolean>(false);
  const [copiedPath, setCopiedPath] = useState<boolean>(false);

  async function handleOpenDataDir(): Promise<void> {
    setOpeningDir(true);
    try {
      const res = await api.openDataDir();
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        onNotify('已在访达中打开数据目录', 'info');
      } else {
        onNotify(`无法打开数据目录：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '打开数据目录异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setOpeningDir(false);
      }
    }
  }

  async function handleCopyDataDir(): Promise<void> {
    try {
      await navigator.clipboard.writeText(dataDir);
      if (!isMountedRef.current) {
        return;
      }
      setCopiedPath(true);
      onNotify('已复制本地数据目录路径', 'info');
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedPath(false);
        }
      }, 1500);
    } catch {
      onNotify('复制路径失败', 'error');
    }
  }

  return { openingDir, copiedPath, handleOpenDataDir, handleCopyDataDir };
}
