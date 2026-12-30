import { BrowserWindow } from 'electron';
import type { WebContents } from 'electron';
import { CREATOR_PORTAL_PARTITION, CREATOR_USER_AGENT, guardPortalNavigation } from './creatorPortalAllowlist';
import { isAbortError } from './creatorPortalHelpers';
import type { FanqiePage } from './fanqieSession';

const STEP_TIMEOUT_MS = 120_000;
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** 上次发布失败时留着给作者看的窗口，下次发布前关掉 */
let leftover: BrowserWindow | null = null;

/**
 * 打开网址，等到页面真的换过去才算数。番茄提交后会自己跳去章节管理，这时 loadURL 会被打断，
 * 或者把上一页加载完当成新页面打开了：接着填就填在旧页面上，下一章当场发不出去。
 */
export async function openAt(contents: WebContents, url: string): Promise<void> {
  const target = url.split('?')[0];
  // 番茄打开写作页后会自己跳到带草稿号的地址，所以只比开头
  const arrived = (): boolean => !contents.isLoadingMainFrame() && contents.mainFrame.url.startsWith(target);
  let failure: unknown = null;
  for (let i = 0; i < 3; i += 1) {
    failure = null;
    await contents.loadURL(url, { userAgent: CREATOR_USER_AGENT }).catch((err: unknown) => { failure = err; });
    // 页面停下来一秒还没到，说明这次跳转被顶掉了，重开
    for (let still = 0; still < 10; still = contents.isLoadingMainFrame() ? 0 : still + 1) {
      if (arrived()) return;
      await wait(100);
    }
  }
  // 停在别的地址（比如要重新登录）不在这里报，后面读不到作品时会说清楚
  if (failure && !isAbortError(failure)) throw failure;
}

/** 打开一个看得见的番茄后台窗口，沿用「扫码登录」的登录态；作者关掉窗口就等于停止发布 */
export function openFanqieWindow(): FanqiePage {
  if (leftover && !leftover.isDestroyed()) leftover.destroy();
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    title: '正在发布到番茄 · 关掉这个窗口就会停止',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      sandbox: true,
      partition: CREATOR_PORTAL_PARTITION,
      // 窗口被挡住时页面计时器也要照常走，否则发到一半会卡住
      backgroundThrottling: false,
    },
  });
  leftover = win;
  const contents = win.webContents;
  win.on('page-title-updated', (event) => event.preventDefault());
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  guardPortalNavigation(contents, () => 'fanqie');

  const closed = new Promise<never>((_resolve, reject) => {
    win.once('closed', () => reject(new Error('发布窗口已关闭，后面的章节没有发')));
  });
  closed.catch(() => undefined);

  const limited = async <T>(task: Promise<T>): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('番茄页面太久没有反应，已停下')), STEP_TIMEOUT_MS);
    });
    try {
      return await Promise.race([task, closed, timeout]);
    } finally {
      clearTimeout(timer);
    }
  };

  return {
    load: (url) => limited(openAt(contents, url)),
    run: (script) => limited(contents.executeJavaScript(script, true) as Promise<unknown>),
    stopped: (reason) => {
      if (!win.isDestroyed()) win.setTitle(`已停下：${reason.slice(0, 60)} · 关掉窗口，回软件再点一次发布就会接着发`);
    },
    close: () => {
      if (!win.isDestroyed()) win.destroy();
    },
  };
}
