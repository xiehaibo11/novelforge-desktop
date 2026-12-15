import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow, Menu, nativeImage, safeStorage, session, shell } from 'electron';
import type { BrowserWindowConstructorOptions, MenuItemConstructorOptions } from 'electron';
import { THEME_PRESETS } from '../shared/constants';
import type { AppThemeId } from '../shared/types';
import { registerIpcHandlers } from './ipcHandlers';
import { DeAiService } from './services/deAiService';
import { FanqieService } from './services/fanqieService';
import { FusionService } from './services/fusionService';
import { ReaderViewService } from './services/readerViewService';
import { StorageService } from './services/storageService';
import type { SecretCipher } from './services/storageService';
import { TitleCheckService } from './services/titleCheckService';
import { WriterService } from './services/writerService';

const APP_TITLE = '穿书热更工坊 · NovelForge Desktop';
const isSmokeTest = process.env.NOVELFORGE_SMOKE_TEST === '1';
const devServerUrl =
  process.env.VITE_DEV_SERVER_URL?.trim() ||
  (process.env.ELECTRON_DEV === '1' ? 'http://localhost:5173' : null);
const prodIndexPath = path.resolve(__dirname, '../../dist/index.html');
const appIconPath = path.resolve(__dirname, '../../build/icon.png');

let mainWindow: BrowserWindow | null = null;

function loadAppIcon(): Electron.NativeImage | undefined {
  try {
    const img = nativeImage.createFromPath(appIconPath);
    return img.isEmpty() ? undefined : img;
  } catch {
    return undefined;
  }
}

interface SmokeCheckPayload {
  readonly mounted: boolean;
  readonly hasDesktopApi: boolean;
}

function isSmokeCheckPayload(value: unknown): value is SmokeCheckPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return typeof record.mounted === 'boolean' && typeof record.hasDesktopApi === 'boolean';
}

function isAllowedNavigation(targetUrl: string): boolean {
  try {
    const parsed = new URL(targetUrl);
    if (devServerUrl) {
      return parsed.origin === new URL(devServerUrl).origin;
    }
    if (parsed.protocol !== 'file:') {
      return false;
    }
    return path.resolve(fileURLToPath(parsed)) === prodIndexPath;
  } catch {
    return false;
  }
}

function setupApplicationMenu(isDev: boolean): void {
  const isMac = process.platform === 'darwin';
  const viewSubmenu: MenuItemConstructorOptions[] = [
    ...(isDev
      ? [
          { role: 'reload' as const },
          { role: 'forceReload' as const },
          { role: 'toggleDevTools' as const },
          { type: 'separator' as const },
        ]
      : []),
    { role: 'resetZoom' },
    { role: 'zoomIn' },
    { role: 'zoomOut' },
    { type: 'separator' },
    { role: 'togglefullscreen' },
  ];

  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' as const },
              { type: 'separator' as const },
              { role: 'services' as const },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const },
            ],
          },
        ]
      : []),
    {
      label: '文件',
      submenu: [isMac ? { role: 'close' } : { role: 'quit' }],
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        ...(isMac
          ? [
              { role: 'pasteAndMatchStyle' as const },
              { role: 'delete' as const },
              { role: 'selectAll' as const },
            ]
          : [
              { role: 'delete' as const },
              { type: 'separator' as const },
              { role: 'selectAll' as const },
            ]),
      ],
    },
    {
      label: '视图',
      submenu: viewSubmenu,
    },
    {
      label: '窗口',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac ? [{ type: 'separator' as const }, { role: 'front' as const }] : []),
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function verifyRendererMounted(
  win: BrowserWindow,
  finish: (ok: boolean, message: string) => void,
): Promise<void> {
  const probeScript = `(() => {
    const root = document.getElementById('root');
    return {
      mounted: Boolean(root && root.innerHTML.trim().length > 0),
      hasDesktopApi: typeof window.desktopApi === 'object' && window.desktopApi !== null,
    };
  })()`;

  let lastPayload: SmokeCheckPayload = { mounted: false, hasDesktopApi: false };

  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (win.isDestroyed()) {
      finish(false, 'window destroyed before smoke verification completed');
      return;
    }
    try {
      const raw: unknown = await win.webContents.executeJavaScript(probeScript, true);
      if (isSmokeCheckPayload(raw)) {
        lastPayload = raw;
        if (lastPayload.mounted) {
          if (!lastPayload.hasDesktopApi) {
            finish(false, 'renderer mounted but window.desktopApi preload bridge is missing');
            return;
          }
          finish(true, 'renderer mounted');
          return;
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      finish(false, `executeJavaScript failed: ${msg}`);
      return;
    }
    await delay(150);
  }

  finish(
    false,
    `root element stayed empty (hasDesktopApi=${String(lastPayload.hasDesktopApi)})`,
  );
}

function attachSmokeTestHooks(win: BrowserWindow): void {
  let finished = false;
  const timeoutHandle = setTimeout(() => {
    finish(false, 'timeout waiting for renderer mount');
  }, 15000);

  const finish = (ok: boolean, message: string): void => {
    if (finished) {
      return;
    }
    finished = true;
    clearTimeout(timeoutHandle);
    if (ok) {
      console.log(`[SMOKE_OK] ${message}`);
    } else {
      console.error(`[SMOKE_FAIL] ${message}`);
    }
    if (!win.isDestroyed()) {
      win.destroy();
    }
    app.exit(ok ? 0 : 1);
  };

  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
    finish(false, `did-fail-load (${errorCode}): ${errorDescription}`);
  });

  win.webContents.on('render-process-gone', (_event, details) => {
    finish(false, `render-process-gone: ${details.reason}`);
  });

  win.webContents.once('did-finish-load', () => {
    void verifyRendererMounted(win, finish);
  });
}

function resolveThemeBackgroundHex(themeId?: AppThemeId): string {
  const matched = THEME_PRESETS.find((preset) => preset.id === themeId);
  return matched?.canvasHex ?? '#f1f5f9';
}

function createMainWindow(
  appIcon?: Electron.NativeImage,
  backgroundColor = '#f1f5f9',
): BrowserWindow {
  const options: BrowserWindowConstructorOptions = {
    width: 1400,
    height: 880,
    minWidth: 1120,
    minHeight: 720,
    show: false,
    backgroundColor,
    title: APP_TITLE,
    ...(appIcon ? { icon: appIcon } : {}),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      // Preload is compiled by tsc (CommonJS) and requires ../shared/ipc;
      // contextIsolation + nodeIntegration:false enforce renderer isolation.
      sandbox: false,
    },
  };

  if (process.platform === 'darwin') {
    options.titleBarStyle = 'hiddenInset';
    options.trafficLightPosition = { x: 16, y: 16 };
  }

  const win = new BrowserWindow(options);

  win.once('ready-to-show', () => {
    if (!isSmokeTest) {
      win.show();
    }
  });

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:') {
        void shell.openExternal(parsed.toString());
      }
    } catch {
      // Ignore malformed external URLs
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAllowedNavigation(targetUrl)) {
      event.preventDefault();
    }
  });

  if (isSmokeTest) {
    attachSmokeTestHooks(win);
  }

  if (devServerUrl) {
    void win.loadURL(devServerUrl);
  } else {
    void win.loadFile(prodIndexPath);
  }

  return win;
}

function createElectronSecretCipher(): SecretCipher {
  return {
    isAvailable: (): boolean => {
      try {
        return safeStorage.isEncryptionAvailable();
      } catch {
        return false;
      }
    },
    encrypt: (plain: string): string => safeStorage.encryptString(plain).toString('base64'),
    decrypt: (cipherText: string): string =>
      safeStorage.decryptString(Buffer.from(cipherText, 'base64')),
  };
}

function installProductionCsp(): void {
  if (devServerUrl) {
    return;
  }
  const prodCsp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; ');

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [prodCsp],
      },
    });
  });
}

void app.whenReady().then(async () => {
  installProductionCsp();
  const dataDir = path.join(app.getPath('userData'), 'novelforge-data');
  const storage = new StorageService(dataDir, createElectronSecretCipher());
  const readerView = new ReaderViewService();
  const fanqie = new FanqieService(async () => (await storage.getSettings()).fanqie, {
    directoryFetcher: (url, init) => readerView.fetchWithSession(url, init),
  });
  const fusion = new FusionService(async () => (await storage.getSettings()).llm);
  const deAi = new DeAiService(async () => (await storage.getSettings()).llm);
  const writer = new WriterService(async () => (await storage.getSettings()).llm, deAi);
  const titleCheck = new TitleCheckService({
    getLocalTitles: () => storage.getKnownLocalTitles(),
    getFanqieSearchTemplate: async () => (await storage.getSettings()).fanqie.searchApiTemplate,
  });

  registerIpcHandlers({
    storage,
    fanqie,
    fusion,
    deAi,
    writer,
    readerView,
    titleCheck,
    getMainWindow: () => mainWindow,
  });

  setupApplicationMenu(Boolean(devServerUrl));
  const appIcon = loadAppIcon();
  if (process.platform === 'darwin' && appIcon && app.dock) {
    app.dock.setIcon(appIcon);
  }
  const initialSettings = await storage.getSettings();
  const initialBg = resolveThemeBackgroundHex(initialSettings.appearance?.theme);
  mainWindow = createMainWindow(appIcon, initialBg);

  app.on('activate', () => {
    if (!isSmokeTest && BrowserWindow.getAllWindows().length === 0) {
      void storage.getSettings().then((latestSettings) => {
        if (BrowserWindow.getAllWindows().length === 0) {
          mainWindow = createMainWindow(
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
