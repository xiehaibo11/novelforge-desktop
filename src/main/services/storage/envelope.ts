import { getPlatform } from '../../platform';
import * as path from '../../platform/path';
import { SCHEMA_VERSION } from './types';
import type { StorageContext, VersionedEnvelope } from './types';
import { isErrnoException, isRecord } from './guards';

/** 建目录、写临时文件、落盘、改名都在宿主里一步做完：中途被杀不会留下半个存档 */
export async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  await getPlatform().fs.writeAtomic(filePath, JSON.stringify(data, null, 2));
}

export function filePath(ctx: StorageContext, fileName: string): string {
  return path.join(ctx.dataDir, fileName);
}

export async function readEnvelope<T>(ctx: StorageContext, fileName: string): Promise<VersionedEnvelope<T> | null> {
  const targetPath = filePath(ctx, fileName);
  try {
    const content = await getPlatform().fs.readText(targetPath);
    const parsed: unknown = JSON.parse(content);
    if (!isRecord(parsed) || typeof parsed.schemaVersion !== 'number' || !('data' in parsed)) {
      await backupCorruptFile(targetPath);
      return null;
    }
    return {
      schemaVersion: parsed.schemaVersion,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      seeded: typeof parsed.seeded === 'boolean' ? parsed.seeded : undefined,
      data: parsed.data as T,
    };
  } catch (err: unknown) {
    if (isErrnoException(err) && err.code === 'ENOENT') {
      return null;
    }
    // 只有解析失败才视为损坏并备份；EACCES/EIO 等读取错误直接抛出，避免把好文件改名
    if (err instanceof SyntaxError) {
      await backupCorruptFile(targetPath);
      return null;
    }
    throw err;
  }
}

export async function backupCorruptFile(targetPath: string): Promise<void> {
  const backupPath = `${targetPath}.corrupt.${Date.now()}`;
  await getPlatform().fs.rename(targetPath, backupPath).catch(() => undefined);
}

export async function writeEnvelope<T>(ctx: StorageContext, fileName: string, data: T, seeded?: boolean): Promise<void> {
  const envelope: VersionedEnvelope<T> = {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    ...(seeded !== undefined ? { seeded } : {}),
    data,
  };
  await writeJsonAtomic(filePath(ctx, fileName), envelope);
}
