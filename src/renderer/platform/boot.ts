// 界面启动前的装配：在 Tauri 里注入 Rust 宿主、建好核心、挂上 window.desktopApi。
// 在普通浏览器里什么都不做，界面会走 useDesktopApi 的兜底实现；开发时带 ?demo 则用内存里的演示宿主。
import { isTauri } from '@tauri-apps/api/core';
import { createCore } from '../../main/core';
import { setPlatform } from '../../main/platform';
import { createTauriPlatform } from './tauri';
import { createTauriHosts } from './tauri/hosts';
import { readSmokeInfo } from './tauri/smoke';
import type { SmokeInfo } from './tauri/smoke';

export interface BootResult {
  /** 冒烟检查模式下才有：界面挂载后由 main.tsx 交给 runSmokeChecks */
  readonly smoke: SmokeInfo | null;
}

async function bootDemo(): Promise<void> {
  // 动态引入：演示宿主不进正式包
  const demo = await import('./demo');
  setPlatform(demo.createDemoPlatform());
  const core = await createCore(demo.createDemoHosts(), { smokeTest: true });
  window.desktopApi = core.desktopApi;
}

export async function bootDesktop(): Promise<BootResult> {
  if (!isTauri()) {
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')) {
      await bootDemo();
    }
    return { smoke: null };
  }
  const smoke = await readSmokeInfo();
  setPlatform(await createTauriPlatform());
  const core = await createCore(createTauriHosts(), { smokeTest: smoke !== null });
  window.desktopApi = core.desktopApi;
  return { smoke };
}
