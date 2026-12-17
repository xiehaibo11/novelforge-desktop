import { BrowserWindow } from 'electron';

export interface RenderHtmlPngOptions {
  readonly html: string;
  readonly width: number;
  readonly height: number;
  readonly transparent?: boolean;
}

/**
 * 利用 Electron 内置 Chromium 离屏渲染高清中文故事板画面或透明中文字幕 PNG，
 * 避免依赖系统 FFmpeg drawtext/libass 编译开关，原生享受 macOS/Windows 高质量中文字体渲染。
 */
export async function renderHtmlToPngBuffer(opts: RenderHtmlPngOptions): Promise<Buffer> {
  const win = new BrowserWindow({
    width: opts.width,
    height: opts.height,
    show: false,
    frame: false,
    transparent: Boolean(opts.transparent),
    backgroundColor: opts.transparent ? '#00000000' : '#0f172a',
    enableLargerThanScreen: true,
    webPreferences: {
      offscreen: true,
      contextIsolation: true,
      nodeIntegration: false,
      javascript: false,
    },
  });

  try {
    win.setContentSize(opts.width, opts.height);
    const dataUrl = `data:text/html;charset=utf-8,${encodeURIComponent(opts.html)}`;
    await win.loadURL(dataUrl);
    // Give layout & font paint one frame to settle
    await new Promise((resolve) => setTimeout(resolve, 60));
    const image = await win.webContents.capturePage({
      x: 0,
      y: 0,
      width: opts.width,
      height: opts.height,
    });
    const resized =
      image.getSize().width !== opts.width || image.getSize().height !== opts.height
        ? image.resize({ width: opts.width, height: opts.height, quality: 'best' })
        : image;
    return resized.toPNG();
  } finally {
    if (!win.isDestroyed()) {
      win.destroy();
    }
  }
}
