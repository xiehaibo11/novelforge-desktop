// 书稿自动备份：定时把整套存档抄一份到 backups/，存档写坏或误删时能找回来。恢复时把里面的文件拷回数据目录。
import { getPlatform } from '../../platform';
import * as path from '../../platform/path';
import type { StorageContext } from './types';

const BACKUP_DIR = 'backups';
const KEEP_RECENT = 24;
const KEEP_DAYS = 14;
/** 只抄正式存档；.bak、.corrupt、.tmp 名字里还有别的点，不算 */
const DATA_FILE = /^[A-Za-z0-9_-]+\.json$/;
const BACKUP_NAME = /^\d{4}-\d{2}-\d{2}_\d{6}$/;

function backupName(now: Date): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  const day = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  return `${day}_${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
}

async function listBackups(root: string): Promise<string[]> {
  return (await getPlatform().fs.readDir(root)).filter((name) => BACKUP_NAME.test(name)).sort().reverse();
}

/** 最近的 24 份都留，更早的每天留最后一份，留 14 天 */
async function prune(root: string): Promise<void> {
  const days = new Set<string>();
  for (const [index, name] of (await listBackups(root)).entries()) {
    const day = name.slice(0, 10);
    const lastOfDay = !days.has(day) && days.size < KEEP_DAYS;
    days.add(day);
    if (index >= KEEP_RECENT && !lastOfDay) await getPlatform().fs.remove(path.join(root, name), { recursive: true });
  }
}

/** 上次备份之后存档有变动才备份；返回新备份的目录，没备份返回 null */
export async function backupData(ctx: StorageContext, now = new Date()): Promise<string | null> {
  const fs = getPlatform().fs;
  const root = path.join(ctx.dataDir, BACKUP_DIR);
  await fs.mkdir(root);
  const files = (await fs.readDir(ctx.dataDir)).filter((name) => DATA_FILE.test(name));
  if (files.length === 0) return null;

  const [latest] = await listBackups(root);
  if (latest) {
    const { mtimeMs: backedUpAt } = await fs.stat(path.join(root, latest));
    const stats = await Promise.all(files.map((name) => fs.stat(path.join(ctx.dataDir, name))));
    if (stats.every((s) => s.mtimeMs <= backedUpAt)) return null;
  }

  // 抄完再改名：中途退出不会留下看着完整、其实缺文件的备份
  const target = path.join(root, backupName(now));
  const partial = path.join(root, 'partial');
  await fs.remove(partial, { recursive: true });
  await fs.mkdir(partial);
  for (const name of files) await fs.copyFile(path.join(ctx.dataDir, name), path.join(partial, name));
  await fs.rename(partial, target);
  await prune(root);
  return target;
}
