import fs from 'node:fs/promises';
import path from 'node:path';
import { SCHEMA_VERSION } from './types';
import type { StorageContext, VersionedEnvelope } from './types';
import { isErrnoException, isRecord } from './guards';

export async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  const dir = path.dirname(filePath);
  const nonce = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  const tmpPath = `${filePath}.${nonce}.tmp`;
  await fs.mkdir(dir, { recursive: true });
  try {
    const handle = await fs.open(tmpPath, 'w');
    try {
      await handle.writeFile(JSON.stringify(data, null, 2), 'utf8');
      // 先落盘再改名：断电或系统崩溃时不会留下「名字已换、内容为空」的存档
      await handle.sync();
    } finally {
      await handle.close();
    }
    await fs.rename(tmpPath, filePath);
  } catch (err: unknown) {
    await fs.rm(tmpPath, { force: true }).catch(() => undefined);
    throw err;
  }
}

export function filePath(ctx: StorageContext, fileName: string): string {
  return path.join(ctx.dataDir, fileName);
}

export async function readEnvelope<T>(ctx: StorageContext, fileName: string): Promise<VersionedEnvelope<T> | null> {
  const targetPath = filePath(ctx, fileName);
  try {
    const content = await fs.readFile(targetPath, 'utf8');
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
  await fs.rename(targetPath, backupPath).catch(() => undefined);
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
