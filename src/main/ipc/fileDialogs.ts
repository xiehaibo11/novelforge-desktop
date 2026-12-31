// IPC 文件对话框：文本导入导出。

import type { ExportFileRequest, ImportTextResult, Result } from '../../shared/types';
import { getPlatform } from '../platform';
import * as path from '../platform/path';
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

export async function handleImportTextFile(): Promise<Result<ImportTextResult | null>> {
  const { fs, shell } = getPlatform();
  const picked = await shell.pickFile({
    title: '导入小说稿件或设定文本',
    filters: [{ name: '文本与小说稿件', extensions: ['txt', 'md', 'json'] }],
  });
  if (!picked) {
    return { ok: true, data: null };
  }

  const resolvedPath = path.resolve(picked);
  const ext = path.extname(resolvedPath).toLowerCase();
  if (!ALLOWED_IMPORT_EXTENSIONS.has(ext)) {
    return validationError(`仅支持导入 .txt、.md、.json 文件，当前格式不受支持: ${ext || '无扩展名'}`);
  }

  const stat = await fs.stat(resolvedPath);
  if (!stat.isFile) {
    return validationError('所选路径不是有效文件');
  }
  if (stat.size > MAX_TEXT_FILE_BYTES) {
    return {
      ok: false,
      error: { code: 'FILE_TOO_LARGE', message: '导入文件不能超过 10 MB' },
    };
  }

  const content = await fs.readText(resolvedPath);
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
): Promise<Result<{ savedPath: string } | null>> {
  if (new TextEncoder().encode(req.content).length > MAX_TEXT_FILE_BYTES) {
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
  const { fs, shell } = getPlatform();
  const picked = await shell.pickSavePath({
    title: '导出文档',
    defaultName: sanitizeFileName(req.defaultFileName, req.extension),
    filters: [{ name: filterNames[req.extension], extensions: [req.extension] }],
  });
  if (!picked) {
    return { ok: true, data: null };
  }

  let targetPath = path.resolve(picked);
  const ext = path.extname(targetPath).toLowerCase();
  if (!ext) {
    targetPath = `${targetPath}.${req.extension}`;
  } else if (!ALLOWED_EXPORT_EXTENSIONS.has(ext)) {
    return validationError(
      `仅支持导出 .txt、.md、.json、.csv 格式文件，当前格式不受支持: ${ext}`,
    );
  }

  await fs.writeAtomic(targetPath, req.content);
  return { ok: true, data: { savedPath: targetPath } };
}
