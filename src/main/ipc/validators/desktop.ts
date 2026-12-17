// IPC 入参校验：导出文件与外链地址。

import type { ExportFileRequest } from '../../../shared/types';
import { EXPORT_EXTENSIONS } from '../allowlists';
import { isOneOf, isRecord } from '../guards';

export function parseExportFileRequest(raw: unknown): ExportFileRequest | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    typeof raw.defaultFileName !== 'string' ||
    typeof raw.content !== 'string' ||
    !isOneOf(raw.extension, EXPORT_EXTENSIONS)
  ) {
    return null;
  }

  return {
    defaultFileName: raw.defaultFileName,
    content: raw.content,
    extension: raw.extension,
  };
}

export function isValidHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
