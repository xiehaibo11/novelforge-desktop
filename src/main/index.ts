import path from 'node:path';
import { app, BrowserWindow, protocol } from 'electron';
import { setupApplicationMenu } from './app/appMenu';
import { registerNovelforgeMediaProtocol } from './app/mediaProtocol';
import { createElectronSecretCipher, installProductionCsp } from './app/security';
import type { MainWindowEnv } from './app/window';
import { createMainWindow, loadAppIcon, resolveThemeBackgroundHex } from './app/window';
import { registerIpcHandlers } from './ipcHandlers';
import { CreatorPortalService } from './services/creatorPortalService';
import { DeAiService } from './services/deAiService';
import { FanqieService } from './services/fanqieService';
import { FusionService } from './services/fusionService';
import { renderHtmlToPngBuffer } from './services/offscreenPngRenderer';
import { ProjectAgentService } from './services/projectAgentService';
import { openFanqieWindow } from './services/publish/fanqieWindow';
import { PublishService } from './services/publishService';
import { ReaderViewService } from './services/readerViewService';
import { StorageService } from './services/storageService';
import { TitleCheckService } from './services/titleCheckService';
import { VideoDramaService } from './services/videoDramaService';
import { WriterService } from './services/writerService';
import { syncMainSkillSettings } from './services/writer/skillBlock';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'novelforge-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
    },
  },
]);

const BACKUP_INTERVAL_MS = 30 * 60 * 1000;
const isSmokeTest = process.env.NOVELFORGE_SMOKE_TEST === '1';
const devServerUrl =
  process.env.VITE_DEV_SERVER_URL?.trim() ||
  (process.env.ELECTRON_DEV === '1' ? 'http://localhost:5173' : null);
const prodIndexPath = path.resolve(__dirname, '../../dist/index.html');
const appIconPath = path.resolve(__dirname, '../../build/icon.png');
const preloadPath = path.join(__dirname, '../preload/index.js');
const windowEnv: MainWindowEnv = { isSmokeTest, devServerUrl, prodIndexPath, preloadPath };

let mainWindow: BrowserWindow | null = null;

function handleMainWindowClosed(win: BrowserWindow): void {
  if (mainWindow === win) {
    mainWindow = null;
  }
}

void app.whenReady().then(async () => {
  installProductionCsp(devServerUrl);
  const dataDir = path.join(app.getPath('userData'), 'novelforge-data');
  const videoMediaRoot = path.resolve(path.join(dataDir, 'video-studio'));
  registerNovelforgeMediaProtocol(videoMediaRoot);

  const storage = new StorageService(dataDir, createElectronSecretCipher());
  const backUp = (): void => {
    storage.backupData().catch((err: unknown) => console.error('[backup] 书稿自动备份失败', err));
  };
  if (!isSmokeTest) {
    backUp();
    setInterval(backUp, BACKUP_INTERVAL_MS);
  }
  const readerView = new ReaderViewService();
  const creatorPortal = new CreatorPortalService();
  const fanqie = new FanqieService(async () => (await storage.getSettings()).fanqie, {
    directoryFetcher: (url, init) => readerView.fetchWithSession(url, init),
  });
  const fusion = new FusionService(async () => (await storage.getSettings()).llm);
  const deAi = new DeAiService(async () => (await storage.getSettings()).llm);
  const writer = new WriterService(async () => (await storage.getSettings()).llm);
  const publish = new PublishService(storage, openFanqieWindow);
  const videoDrama = new VideoDramaService({
    storage,
    getLlmConfig: async () => (await storage.getSettings()).llm,
    htmlToPng: renderHtmlToPngBuffer,
  });
  const titleCheck = new TitleCheckService({
    getLocalTitles: () => storage.getKnownLocalTitles(),
    getFanqieSearchTemplate: async () => (await storage.getSettings()).fanqie.searchApiTemplate,
  });
  const projectAgent = new ProjectAgentService({
    storage,
    fanqie,
    fusion,
    titleCheck,
  });

  registerIpcHandlers({
    storage,
    fanqie,
    fusion,
    deAi,
    writer,
    readerView,
    creatorPortal,
    publish,
    videoDrama,
    titleCheck,
    projectAgent,
    getMainWindow: () => mainWindow,
  });

  setupApplicationMenu(Boolean(devServerUrl));
  const appIcon = loadAppIcon(appIconPath);
  if (process.platform === 'darwin' && appIcon && app.dock) {
    app.dock.setIcon(appIcon);
  }
  const initialSettings = await storage.getSettings();
  syncMainSkillSettings(initialSettings.skills);
  const initialBg = resolveThemeBackgroundHex(initialSettings.appearance?.theme);
  mainWindow = createMainWindow(windowEnv, handleMainWindowClosed, appIcon, initialBg);

  app.on('activate', () => {
    // 番茄发布窗口可能还开着，所以看主窗口在不在，不数窗口
    if (!isSmokeTest && !mainWindow) {
      void storage.getSettings().then((latestSettings) => {
        if (!mainWindow) {
          mainWindow = createMainWindow(
            windowEnv,
            handleMainWindowClosed,
            appIcon,
            resolveThemeBackgroundHex(latestSettings.appearance?.theme),
          );
        }
      });
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' || isSmokeTest) {
    app.quit();
  }
});
