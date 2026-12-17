import { WebContentsView, session } from 'electron';
import type { BrowserWindow } from 'electron';
import { CREATOR_PLATFORMS } from '../../shared/constants';
import type {
  CreatorPlatformId,
  CreatorPortalAuthStatus,
  ReaderBounds,
} from '../../shared/types';
import { CREATOR_PORTAL_PARTITION, CREATOR_USER_AGENT, isAllowedCreatorPortalUrl, matchesDomainList } from './publish/creatorPortalAllowlist';
import { isAbortError, toClampedBounds } from './publish/creatorPortalHelpers';

export { CREATOR_PORTAL_PARTITION, isAllowedCreatorPortalUrl } from './publish/creatorPortalAllowlist';


/**
 * 管理应用内嵌套的官方网文创作者后台视图（基于 Electron WebContentsView）。
 * - 独立安全沙盒（sandbox: true, contextIsolation: true, nodeIntegration: false, 无 preload）
 * - 严格 HTTPS 官站白名单，仅加载选定平台的官方作家后台与官方登录页
 * - 独立持久会话分区（persist:creator-portal），作者合法扫码/短信登录后重启软件免重登
 * - 绝不窃取密码、绝不注入破解脚本、绝不绕过验证码或平台风控
 */
export class CreatorPortalService {
  private view: WebContentsView | null = null;
  private hostWindow: BrowserWindow | null = null;
  private activePlatform: CreatorPlatformId = 'fanqie';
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
        partition: CREATOR_PORTAL_PARTITION,
      },
    });

    view.setBackgroundColor('#ffffff');

    view.webContents.setWindowOpenHandler(({ url }) => {
      const safe = isAllowedCreatorPortalUrl(this.activePlatform, url);
      if (safe && !view.webContents.isDestroyed()) {
        void view.webContents.loadURL(safe, { userAgent: CREATOR_USER_AGENT }).catch(() => undefined);
      }
      return { action: 'deny' };
    });

    // 重定向与 iframe 内导航同样要过白名单，否则可被 30x 或子框架绕过
    const guardNavigation = (event: Electron.Event, targetUrl: string): void => {
      if (!isAllowedCreatorPortalUrl(this.activePlatform, targetUrl)) {
        event.preventDefault();
      }
    };
    view.webContents.on('will-navigate', (event, targetUrl) => guardNavigation(event, targetUrl));
    view.webContents.on('will-redirect', (event, targetUrl) => guardNavigation(event, targetUrl));
    view.webContents.on('will-frame-navigate', (event) => guardNavigation(event, event.url));

    view.webContents.on('did-finish-load', () => {
      try {
        session.fromPartition(CREATOR_PORTAL_PARTITION).flushStorageData();
      } catch {
        // Ignore flush race
      }
    });

    view.webContents.on('did-navigate', () => {
      try {
        session.fromPartition(CREATOR_PORTAL_PARTITION).flushStorageData();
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

  public async open(
    win: BrowserWindow,
    platform: CreatorPlatformId,
    bounds: ReaderBounds,
    customUrl?: string,
  ): Promise<string> {
    if (win.isDestroyed()) {
      throw new Error('主窗口已关闭，无法打开创作者工作台');
    }
    const meta = CREATOR_PLATFORMS[platform];
    if (!meta) {
      throw new Error('不支持的创作者平台');
    }

    const targetRaw = customUrl?.trim() || meta.url;
    const safeUrl = isAllowedCreatorPortalUrl(platform, targetRaw);
    if (!safeUrl) {
      throw new Error(`仅允许加载 ${meta.label} 官方 HTTPS 域名页面`);
    }

    this.activePlatform = platform;
    const view = this.ensureView(win);
    view.setBounds(toClampedBounds(win, bounds));

    const seq = this.loadSeq + 1;
    this.loadSeq = seq;

    try {
      await view.webContents.loadURL(safeUrl, { userAgent: CREATOR_USER_AGENT });
    } catch (err: unknown) {
      if (isAbortError(err) || this.loadSeq !== seq || !this.view) {
        return safeUrl;
      }
      this.close();
      throw new Error(
        err instanceof Error
          ? `加载 ${meta.label} 失败：${err.message}`
          : `加载 ${meta.label} 失败`,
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

  private buildStatusFromCookies(
    platform: CreatorPlatformId,
    allCookies: readonly Electron.Cookie[],
  ): CreatorPortalAuthStatus {
    const meta = CREATOR_PLATFORMS[platform];
    const platformCookies = allCookies.filter((cookie) => {
      const domain = (cookie.domain ?? '').replace(/^\./, '').toLowerCase();
      return matchesDomainList(domain, meta.authCookieDomains);
    });

    const authHints =
      /(session|sid_tt|uid_tt|passport|token|uin|skey|pt2gguin|ywguid|writer|author|login|auth|userid|uid|zhid|jjuid|cookie_user|access_?token|c_csc|qimao_?user|wtzw_?token|sq_?token|faloo)/i;
    const loggedIn = platformCookies.some(
      (c) => authHints.test(c.name) && c.value.trim().length > 0,
    );

    const currentUrl =
      this.view && !this.view.webContents.isDestroyed() && this.activePlatform === platform
        ? this.view.webContents.getURL()
        : undefined;

    return {
      platform,
      loggedIn,
      cookieCount: platformCookies.length,
      ...(currentUrl ? { currentUrl } : {}),
      checkedAt: new Date().toISOString(),
      summary: loggedIn
        ? `已扫码登录 ${meta.label}（本地会话持久保存，重启免重登）`
        : `未登录 ${meta.label}，支持 ${meta.qrMethods.join(' / ')}`,
    };
  }

  public async getAuthStatus(platform: CreatorPlatformId): Promise<CreatorPortalAuthStatus> {
    const sess = session.fromPartition(CREATOR_PORTAL_PARTITION);
    sess.flushStorageData();
    const allCookies = await sess.cookies.get({});
    return this.buildStatusFromCookies(platform, allCookies);
  }

  public async getAllAuthStatuses(): Promise<CreatorPortalAuthStatus[]> {
    const sess = session.fromPartition(CREATOR_PORTAL_PARTITION);
    sess.flushStorageData();
    const allCookies = await sess.cookies.get({});
    const platforms = Object.keys(CREATOR_PLATFORMS) as CreatorPlatformId[];
    return platforms.map((platform) => this.buildStatusFromCookies(platform, allCookies));
  }

  public async logout(platform: CreatorPlatformId): Promise<CreatorPortalAuthStatus> {
    const meta = CREATOR_PLATFORMS[platform];
    if (this.activePlatform === platform) {
      this.close();
    }
    const sess = session.fromPartition(CREATOR_PORTAL_PARTITION);
    const allCookies = await sess.cookies.get({});
    for (const cookie of allCookies) {
      const domain = (cookie.domain ?? '').replace(/^\./, '').toLowerCase();
      // 仅清理该平台自有登录域 Cookie，避免误清微信/QQ 等跨平台共用登录域
      if (!matchesDomainList(domain, meta.authCookieDomains)) {
        continue;
      }
      const scheme = cookie.secure ? 'https' : 'http';
      const url = `${scheme}://${domain}${cookie.path || '/'}`;
      await sess.cookies.remove(url, cookie.name).catch(() => undefined);
    }
    sess.flushStorageData();
    return {
      platform,
      loggedIn: false,
      cookieCount: 0,
      checkedAt: new Date().toISOString(),
      summary: `已退出 ${meta.label} 并清理该平台本地登录态`,
    };
  }
}
