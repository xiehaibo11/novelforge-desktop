import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BrowserWindow, dialog, nativeImage, shell } from 'electron';
import type { BrowserWindowConstructorOptions } from 'electron';
import { THEME_PRESETS } from '../../shared/constants';
import type { AppThemeId } from '../../shared/types';
import { attachSmokeTestHooks } from './smokeTest';

const APP_TITLE = '穿书热更工坊 · NovelForge Desktop';

export function loadAppIcon(appIconPath: string): Electron.NativeImage | undefined {
  try {
    const img = nativeImage.createFromPath(appIconPath);
    return img.isEmpty() ? undefined : img;
  } catch {
    return undefined;
  }
}

function isAllowedNavigation(targetUrl: string, devServerUrl: string | null, prodIndexPath: string): boolean {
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

export function resolveThemeBackgroundHex(themeId?: AppThemeId): string {
  const matched = THEME_PRESETS.find((preset) => preset.id === themeId);
  return matched?.canvasHex ?? '#f1f5f9';
}

export interface MainWindowEnv {
  readonly isSmokeTest: boolean;
  readonly devServerUrl: string | null;
  readonly prodIndexPath: string;
  readonly preloadPath: string;
}

export function createMainWindow(
  env: MainWindowEnv,
  onClosed: (win: BrowserWindow) => void,
  appIcon?: Electron.NativeImage,
  backgroundColor = '#f1f5f9',
): BrowserWindow {
  const { isSmokeTest, devServerUrl, prodIndexPath, preloadPath } = env;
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
      preload: preloadPath,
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
    onClosed(win);
  });

  // 写作页有未保存修改时会拦截关闭：问一句再决定，不选「直接关闭」就留在窗口里
  win.webContents.on('will-prevent-unload', (event) => {
    const choice = isSmokeTest
      ? 1
      : dialog.showMessageBoxSync(win, {
          type: 'warning',
          buttons: ['返回', '直接关闭'],
          defaultId: 0,
          cancelId: 0,
          message: '有未保存的修改，或 AI 还在写作',
          detail: '现在关闭，没保存的修改和正在写的这一章会丢失。可以先返回，点「停止」或「保存本章」。',
        });
    if (choice === 1) event.preventDefault();
  });

  // 渲染进程崩溃（内存/GPU 等）时自动重载，避免整窗空白；10 秒内重复崩溃不再重载，防止死循环
  let lastCrashReloadAt = 0;
  win.webContents.on('render-process-gone', (_event, details) => {
    if (isSmokeTest || details.reason === 'clean-exit' || win.isDestroyed()) return;
    if (Date.now() - lastCrashReloadAt < 10_000) return;
    lastCrashReloadAt = Date.now();
    console.error(`[window] 渲染进程退出（${details.reason}），正在重新加载`);
    win.webContents.reload();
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
    if (!isAllowedNavigation(targetUrl, devServerUrl, prodIndexPath)) {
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
