import { WebContentsView, session } from 'electron';
import type { BrowserWindow, Rectangle } from 'electron';
import type { FanqieAuthSessionStatus, ReaderBounds } from '../../shared/types';

const READER_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
export const READER_PARTITION = 'persist:fanqie-reader';

const AUTH_COOKIE_NAMES = new Set<string>([
  'sessionid',
  'sessionid_ss',
  'sid_tt',
  'uid_tt',
  'uid_tt_ss',
  'passport_auth_status',
  'passport_auth_status_ss',
]);

export function isAllowedFanqieUrl(rawUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'fanqienovel.com' && !host.endsWith('.fanqienovel.com')) {
    return null;
  }
  return parsed.toString();
}

function toClampedBounds(win: BrowserWindow, bounds: ReaderBounds): Rectangle {
  const zoom = win.webContents.getZoomFactor() || 1;
  const contentBounds = win.getContentBounds();
  const maxWidth = Math.max(200, contentBounds.width);
  const maxHeight = Math.max(200, contentBounds.height);

  const x = Math.max(0, Math.min(maxWidth - 100, Math.round(bounds.x * zoom)));
  const y = Math.max(0, Math.min(maxHeight - 100, Math.round(bounds.y * zoom)));
  const width = Math.max(120, Math.min(maxWidth - x, Math.round(bounds.width * zoom)));
  const height = Math.max(120, Math.min(maxHeight - y, Math.round(bounds.height * zoom)));

  return { x, y, width, height };
}

function isAbortError(err: unknown): boolean {
  if (!(err instanceof Error)) {
    return false;
  }
  const msg = err.message;
  return msg.includes('ERR_ABORTED') || msg.includes('(-3)');
}

/**
 * 管理应用内嵌套的正版番茄阅读视图（基于 Electron WebContentsView）。
 * - 独立沙盒进程与独立会话分区（persist:fanqie-reader），无 preload 桥接
 * - 严格白名单限制仅加载 https://fanqienovel.com 官方页面
 * - 不修改请求头、不剥离 CSP、不绕过任何付费/字体保护
 */
export class ReaderViewService {
  private view: WebContentsView | null = null;
  private hostWindow: BrowserWindow | null = null;
  private attachedWindows = new WeakSet<BrowserWindow>();
  private loadSeq = 0;

  private ensureView(win: BrowserWindow): WebContentsView {
    if (this.view && !this.view.webContents.isDestroyed() && this.hostWindow === win) {
      return this.view;
    }

    this.close();

    const view = new WebContentsView({
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        sandbox: true,
        partition: READER_PARTITION,
      },
    });

    view.setBackgroundColor('#ffffff');

    // 限制内嵌阅读器内所有跳转仅停留在番茄官网域，拦截外部弹窗
    view.webContents.setWindowOpenHandler(({ url }) => {
      const safe = isAllowedFanqieUrl(url);
      if (safe && !view.webContents.isDestroyed()) {
        void view.webContents.loadURL(safe, { userAgent: READER_USER_AGENT }).catch(() => undefined);
      }
      return { action: 'deny' };
    });

    view.webContents.on('will-navigate', (event, targetUrl) => {
      if (!isAllowedFanqieUrl(targetUrl)) {
        event.preventDefault();
      }
    });

    // 官方扫码/手机号登录完成后立即刷盘，确保重启软件后登录态长期持久化
    view.webContents.on('did-finish-load', () => {
      try {
        session.fromPartition(READER_PARTITION).flushStorageData();
      } catch {
        // Ignore flush race
      }
    });

    win.contentView.addChildView(view);
    this.view = view;
    this.hostWindow = win;

    if (!this.attachedWindows.has(win)) {
      this.attachedWindows.add(win);
      win.on('closed', () => {
        if (this.hostWindow === win) {
          this.close();
        }
      });
      win.webContents.on('did-start-navigation', (_e, _url, isInPlace, isMainFrame) => {
        if (isMainFrame && !isInPlace && this.hostWindow === win) {
          this.close();
        }
      });
    }

    return view;
  }

  public async open(win: BrowserWindow, rawUrl: string, bounds: ReaderBounds): Promise<string> {
    if (win.isDestroyed()) {
      throw new Error('主窗口已关闭，无法打开内嵌阅读器');
    }
    const safeUrl = isAllowedFanqieUrl(rawUrl);
    if (!safeUrl) {
      throw new Error('仅允许在应用内加载番茄小说官网（https://fanqienovel.com）正版页面');
    }

    const view = this.ensureView(win);
    view.setBounds(toClampedBounds(win, bounds));

    const seq = this.loadSeq + 1;
    this.loadSeq = seq;

    try {
      await view.webContents.loadURL(safeUrl, { userAgent: READER_USER_AGENT });
    } catch (err: unknown) {
      // 用户快速连续切章或主动关闭阅读器时会触发 ERR_ABORTED，属正常中断
      if (isAbortError(err) || this.loadSeq !== seq || !this.view) {
        return safeUrl;
      }
      // 加载失败时移除原生视图，让底层 React 错误态与重试按钮正常可见
      this.close();
      throw new Error(
        err instanceof Error ? `加载番茄阅读页失败：${err.message}` : '加载番茄阅读页失败',
      );
    }

    return safeUrl;
  }

  public resize(win: BrowserWindow, bounds: ReaderBounds): void {
    if (!this.view || this.view.webContents.isDestroyed() || win.isDestroyed()) {
      return;
    }
    if (this.hostWindow !== win) {
      return;
    }
    this.view.setBounds(toClampedBounds(win, bounds));
  }

  public reload(): void {
    if (!this.view || this.view.webContents.isDestroyed()) {
      return;
    }
    this.view.webContents.reload();
  }

  public close(): void {
    this.loadSeq += 1;
    const view = this.view;
    const host = this.hostWindow;
    this.view = null;
    this.hostWindow = null;

    if (!view) {
      return;
    }
    if (host && !host.isDestroyed()) {
      try {
        host.contentView.removeChildView(view);
      } catch {
        // Ignore if already removed
      }
    }
    if (!view.webContents.isDestroyed()) {
      try {
        view.webContents.close();
      } catch {
        // Ignore close race
      }
    }
  }

  /**
   * 仅检查官方分区中是否存在番茄登录态 Cookie，不返回或记录任何敏感凭据内容。
   */
  public async getAuthStatus(): Promise<FanqieAuthSessionStatus> {
    const sess = session.fromPartition(READER_PARTITION);
    sess.flushStorageData();
    const cookies = await sess.cookies.get({ domain: 'fanqienovel.com' });
    const hasAuthCookie = cookies.some(
      (c) => AUTH_COOKIE_NAMES.has(c.name) && c.value.trim().length > 0,
    );
    return {
      loggedIn: hasAuthCookie,
      cookieCount: cookies.length,
      checkedAt: new Date().toISOString(),
      note: hasAuthCookie
        ? '已持久化保存番茄官方账号登录态（重启软件免重登）；具体章节网页解锁范围由番茄官网按账号 SVIP 权益实时判定。'
        : '尚未登录番茄官方账号；可在应用内通过番茄官方扫码或手机号登录，登录后将自动本地持久化保存会话。',
    };
  }

  public async clearAuthSession(): Promise<FanqieAuthSessionStatus> {
    this.close();
    const sess = session.fromPartition(READER_PARTITION);
    await sess.clearStorageData({
      storages: ['cookies', 'localstorage', 'indexdb', 'cachestorage'],
    });
    sess.flushStorageData();
    return {
      loggedIn: false,
      cookieCount: 0,
      checkedAt: new Date().toISOString(),
      note: '已退出番茄官方账号并清除本地持久化会话。',
    };
  }

  public async fetchWithSession(url: string, init?: RequestInit): Promise<Response> {
    const sess = session.fromPartition(READER_PARTITION);
    return sess.fetch(url, init);
  }
}
