// 核心入口：装配全部服务并注册通道，返回界面层用的 desktopApi。
// 调用前必须先 setPlatform；本文件及其依赖不得引用 node:* 或 electron（tests/platform/browserSafe.test.ts 把关）。
import { createDesktopApi } from '../preload';
import type { DesktopApi } from '../shared/ipc';
import type { LlmConfig } from '../shared/types';
import { registerIpcHandlers } from './ipcHandlers';
import { getPlatform } from './platform';
import type { CoreHosts } from './platform/hosts';
import { DeAiService } from './services/deAiService';
import { FanqieService } from './services/fanqieService';
import { FusionService } from './services/fusionService';
import { ProjectAgentService } from './services/projectAgentService';
import { PublishService } from './services/publishService';
import { StorageService } from './services/storageService';
import { TitleCheckService } from './services/titleCheckService';
import { VideoDramaService } from './services/videoDramaService';
import { WriterService } from './services/writerService';
import { syncMainSkillSettings } from './services/writer/skillBlock';

export type { CoreHosts, CreatorPortalHost, FanqiePage, HtmlToPngRenderer, ReaderViewHost } from './platform/hosts';

const BACKUP_BOOT_DELAY_MS = 200;
const BACKUP_INTERVAL_MS = 30 * 60 * 1000;

export interface Core {
  readonly desktopApi: DesktopApi;
  /** 停掉定时备份 */
  readonly dispose: () => void;
}

export async function createCore(hosts: CoreHosts, options?: { readonly smokeTest?: boolean }): Promise<Core> {
  const { env, secrets } = getPlatform();
  const storage = new StorageService(env.dataDir, secrets);

  let backupBootTimer: ReturnType<typeof setTimeout> | undefined;
  let backupTimer: ReturnType<typeof setInterval> | undefined;
  if (!options?.smokeTest) {
    const backUp = (): void => {
      storage.backupData().catch((err: unknown) => console.error('[backup] 书稿自动备份失败', err));
    };
    // 先让首屏 loadWorkspace 读完书库亮出界面，稍后再做首次增量备份
    backupBootTimer = setTimeout(backUp, BACKUP_BOOT_DELAY_MS);
    backupTimer = setInterval(backUp, BACKUP_INTERVAL_MS);
  }

  const getLlmConfig = async (): Promise<LlmConfig> => (await storage.getSettings()).llm;
  const fanqie = new FanqieService(async () => (await storage.getSettings()).fanqie, {
    directoryFetcher: (url, init) => hosts.readerView.fetchWithSession(url, init),
  });
  const fusion = new FusionService(getLlmConfig);
  const deAi = new DeAiService(getLlmConfig);
  const writer = new WriterService(getLlmConfig);
  const publish = new PublishService(storage, hosts.openFanqiePage);
  const videoDrama = new VideoDramaService({ storage, getLlmConfig, htmlToPng: hosts.htmlToPng });
  const titleCheck = new TitleCheckService({
    getLocalTitles: () => storage.getKnownLocalTitles(),
    getFanqieSearchTemplate: async () => (await storage.getSettings()).fanqie.searchApiTemplate,
  });
  const projectAgent = new ProjectAgentService({ storage, fanqie, fusion, titleCheck });

  registerIpcHandlers({
    storage,
    fanqie,
    fusion,
    deAi,
    writer,
    readerView: hosts.readerView,
    creatorPortal: hosts.creatorPortal,
    publish,
    videoDrama,
    titleCheck,
    projectAgent,
  });

  syncMainSkillSettings((await storage.getSettings()).skills);

  return {
    desktopApi: createDesktopApi(),
    dispose: () => {
      if (backupBootTimer) clearTimeout(backupBootTimer);
      if (backupTimer) clearInterval(backupTimer);
    },
  };
}
