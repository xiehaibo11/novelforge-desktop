// IPC 通道：文本文件导入导出与系统外部动作。

import { shell } from 'electron';
import fs from 'node:fs/promises';
import { IPC_CHANNELS } from '../../../shared/ipc';
import type { ImportTextResult } from '../../../shared/types';
import type { IpcHandlerDeps } from '../deps';
import { handleExportTextFile, handleImportTextFile } from '../fileDialogs';
import { registerChannel } from '../registerChannel';
import { redactSensitiveText, toSafeResult, validationError } from '../safeResult';
import { parseExportFileRequest } from '../validators/desktop';

export function registerDesktopChannels(deps: IpcHandlerDeps): void {
  const { storage, getMainWindow } = deps;
  registerChannel<ImportTextResult | null>(IPC_CHANNELS.FILE_IMPORT_TEXT, async () => {
    try {
      return await handleImportTextFile(getMainWindow);
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : '导入文件失败';
      return {
        ok: false,
        error: { code: 'FILE_IMPORT_ERROR', message: redactSensitiveText(rawMessage) },
      };
    }
  });

  registerChannel<{ savedPath: string } | null>(
    IPC_CHANNELS.FILE_EXPORT_TEXT,
    async (_event, rawReq) => {
      const req = parseExportFileRequest(rawReq);
      if (!req) {
        return validationError('导出参数无效，仅支持 md / txt / json / csv 格式');
      }
      try {
        return await handleExportTextFile(req, getMainWindow);
      } catch (err: unknown) {
        const rawMessage = err instanceof Error ? err.message : '导出文件失败';
        return {
          ok: false,
          error: { code: 'FILE_EXPORT_ERROR', message: redactSensitiveText(rawMessage) },
        };
      }
    },
  );

  registerChannel<string>(IPC_CHANNELS.SHELL_OPEN_DATA_DIR, async () =>
    toSafeResult(async () => {
      const dataDir = storage.getDataDir();
      await fs.mkdir(dataDir, { recursive: true });
      const openErr = await shell.openPath(dataDir);
      if (openErr) {
        throw new Error(`无法打开数据目录: ${openErr}`);
      }
      return dataDir;
    }, 'SHELL_OPEN_ERROR'),
  );

  registerChannel<string>(IPC_CHANNELS.SHELL_OPEN_EXTERNAL, async (_event, rawUrl) => {
    if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
      return validationError('请提供有效的外部链接地址');
    }
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      return validationError('外部链接格式无效');
    }
    if (parsed.protocol !== 'https:') {
      return validationError('出于安全限制，仅允许打开 https:// 协议的正版网页');
    }
    const host = parsed.hostname.toLowerCase();
    if (host !== 'fanqienovel.com' && !host.endsWith('.fanqienovel.com')) {
      return validationError('仅支持跳转至番茄小说官网（fanqienovel.com）正版页面');
    }
    return toSafeResult(async () => {
      await shell.openExternal(parsed.toString());
      return parsed.toString();
    }, 'SHELL_OPEN_EXTERNAL_ERROR');
  });
}
