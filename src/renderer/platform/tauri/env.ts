// 宿主路径与环境变量：启动时向 Rust 要一次快照，之后同步读取。
import type { PlatformEnv } from '../../../main/platform/types';
import { call } from './invoke';

interface EnvSnapshot {
  readonly homeDir: string;
  readonly tempDir: string;
  readonly dataDir: string;
  readonly platform: PlatformEnv['platform'];
  /** 只含 Rust 白名单里、且确实设置了的环境变量 */
  readonly vars: Readonly<Record<string, string | undefined>>;
}

export async function createTauriEnv(): Promise<PlatformEnv> {
  const snapshot = await call<EnvSnapshot>('env_snapshot');
  return {
    homeDir: snapshot.homeDir,
    tempDir: snapshot.tempDir,
    dataDir: snapshot.dataDir,
    platform: snapshot.platform,
    get: (name) => snapshot.vars[name],
  };
}
