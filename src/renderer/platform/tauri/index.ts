// Tauri 宿主：把各项 Rust 能力拼成核心要的 Platform。
import type { Platform } from '../../../main/platform/types';
import { createTauriEnv } from './env';
import { tauriFs } from './fs';
import { tauriHttp } from './http';
import { tauriProcess } from './process';
import { tauriSecrets } from './secrets';
import { tauriShell } from './shell';

export async function createTauriPlatform(): Promise<Platform> {
  return {
    fs: tauriFs,
    process: tauriProcess,
    http: tauriHttp,
    secrets: tauriSecrets,
    shell: tauriShell,
    env: await createTauriEnv(),
  };
}
