// IPC 文件对话框：文本导入导出与原子写入。

import type { OpenDialogOptions, SaveDialogOptions } from 'electron';
import { BrowserWindow, dialog } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { ExportFileRequest, ImportTextResult, Result } from '../../shared/types';
import { ALLOWED_EXPORT_EXTENSIONS, ALLOWED_IMPORT_EXTENSIONS, MAX_TEXT_FILE_BYTES } from './allowlists';
import { validationError } from './safeResult';

function sanitizeFileName(rawName: string, extension: ExportFileRequest['extension']): string {
  const withoutDirs = rawName.replace(/[\\/]+/g, '-').replace(/\.\.+/g, '.');
  const cleaned = withoutDirs
    .replace(/[\x00-\x1f:*?"<>|]/g, '')
    .trim()
    .replace(/^\.+/, '');
  const base = cleaned.length > 0 ? cleaned : 'novelforge-export';
  const expectedExt = `.${extension}`;
  return base.toLowerCase().endsWith(expectedExt) ? base : `${base}${expectedExt}`;
}

async function writeTextAtomic(filePath: string, content: string): Promise<void> {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  try {
    await fs.writeFile(tmpPath, content, 'utf8');
    await fs.rename(tmpPath, filePath);
  } catch (err: unknown) {
    await fs.rm(tmpPath, { force: true }).catch(() => undefined);
    throw err;
  }
}

export async function handleImportTextFile(
  getMainWindow: () => BrowserWindow | null,
): Promise<Result<ImportTextResult | null>> {
  const options: OpenDialogOptions = {
    title: '导入小说稿件或设定文本',
    properties: ['openFile'],
    filters: [{ name: '文本与小说稿件', extensions: ['txt', 'md', 'json'] }],
  };
  const win = getMainWindow();
  const dialogResult =
    win && !win.isDestroyed()
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);

  if (dialogResult.canceled || dialogResult.filePaths.length === 0) {
    return { ok: true, data: null };
  }

  const resolvedPath = path.resolve(dialogResult.filePaths[0]);
  const ext = path.extname(resolvedPath).toLowerCase();
  if (!ALLOWED_IMPORT_EXTENSIONS.has(ext)) {
    return validationError(`仅支持导入 .txt、.md、.json 文件，当前格式不受支持: ${ext || '无扩展名'}`);
  }

  const stat = await fs.stat(resolvedPath);
  if (!stat.isFile()) {
    return validationError('所选路径不是有效文件');
  }
  if (stat.size > MAX_TEXT_FILE_BYTES) {
    return {
      ok: false,
      error: { code: 'FILE_TOO_LARGE', message: '导入文件不能超过 10 MB' },
    };
  }

  const content = await fs.readFile(resolvedPath, 'utf8');
  return {
    ok: true,
    data: {
      filePath: resolvedPath,
      fileName: path.basename(resolvedPath),
      content,
    },
  };
}

export async function handleExportTextFile(
  req: ExportFileRequest,
  getMainWindow: () => BrowserWindow | null,
): Promise<Result<{ savedPath: string } | null>> {
  if (Buffer.byteLength(req.content, 'utf8') > MAX_TEXT_FILE_BYTES) {
    return {
      ok: false,
      error: { code: 'FILE_TOO_LARGE', message: '导出内容超过 10 MB 限制' },
    };
  }

  const filterNames: Record<ExportFileRequest['extension'], string> = {
    md: 'Markdown 文档',
    txt: '纯文本文档',
    json: 'JSON 数据文件',
    csv: 'CSV 表格文件',
    srt: 'SubRip 字幕文件',
  };
  const safeName = sanitizeFileName(req.defaultFileName, req.extension);
  const options: SaveDialogOptions = {
    title: '导出文档',
    defaultPath: safeName,
    filters: [{ name: filterNames[req.extension], extensions: [req.extension] }],
  };

  const win = getMainWindow();
  const saveResult =
    win && !win.isDestroyed()
      ? await dialog.showSaveDialog(win, options)
      : await dialog.showSaveDialog(options);

  if (saveResult.canceled || !saveResult.filePath) {
    return { ok: true, data: null };
  }

  let targetPath = path.resolve(saveResult.filePath);
  const ext = path.extname(targetPath).toLowerCase();
  if (!ext) {
    targetPath = `${targetPath}.${req.extension}`;
  } else if (!ALLOWED_EXPORT_EXTENSIONS.has(ext)) {
    return validationError(
      `仅支持导出 .txt、.md、.json、.csv 格式文件，当前格式不受支持: ${ext}`,
    );
  }

  await writeTextAtomic(targetPath, req.content);
  return { ok: true, data: { savedPath: targetPath } };
}
