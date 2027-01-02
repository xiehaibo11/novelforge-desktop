// 一键发番茄用的发布窗口：看得见，沿用「扫码登录」的登录态；作者关掉这个窗口就等于停止发布。
import { CREATOR_PLATFORMS } from '@shared/constants';
import type { FanqiePage } from '../../../../main/core';
import { HostError } from '../invoke';
import { PORTAL_PROFILE } from './creatorPortal';
import { closeSite, navigateSite, openSite, runInSite, setSiteTitle } from './siteWindow';

const STEP_TIMEOUT_MS = 120_000;
/** 一次跳转等这么久页面还没换，就当它没成，重开 */
const ATTEMPT_MS = 30_000;
const PROBE_MS = 5000;
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const MARK_OLD_PAGE = '(() => { window.__nfOldPage = 1; return location.href; })()';
const PROBE =
  "(() => ({ old: window.__nfOldPage === 1, ready: document.readyState === 'complete', href: location.href }))()";

interface PageState {
  readonly old: boolean;
  readonly ready: boolean;
  readonly href: string;
}

function isPageState(value: unknown): value is PageState {
  const state = value as Partial<PageState> | null;
  return typeof state === 'object' && state !== null && typeof state.href === 'string';
}

/** 宿主的报错换成作者看得懂的话；脚本自己的报错原样往上交 */
function explain(err: unknown): never {
  if (err instanceof HostError && err.code === 'ECLOSED') throw new Error('发布窗口已关闭，后面的章节没有发');
  if (err instanceof HostError && err.code === 'ETIMEDOUT') throw new Error('番茄页面太久没有反应，已停下');
  throw err;
}

/** 页面正在换或还没打开时回 null；窗口没了才抛错 */
async function probe(label: string): Promise<PageState | null> {
  try {
    const state = await runInSite(label, PROBE, PROBE_MS);
    return isPageState(state) ? state : null;
  } catch (err: unknown) {
    if (err instanceof HostError && err.code === 'ECLOSED') throw err;
    return null;
  }
}

/**
 * 打开网址，等到页面真的换过去才算数。番茄提交后会自己跳去章节管理，这时我们的跳转会被顶掉，
 * 或者旧页面还没走：接着填就填在旧页面上，下一章当场发不出去。
 * 系统内核不告诉我们「正在加载」，所以跳转前先在旧页面上做个记号：记号没了、又加载完了，才是新页面。
 */
async function openAt(
  label: string,
  url: string,
  go: (attempt: number) => Promise<void>,
  hasOldPage: boolean,
): Promise<void> {
  const target = url.split('?')[0];
  let moved = false;
  let prevHref = '';
  for (let attempt = 0; attempt < 3; attempt += 1) {
    let marked = false;
    if (hasOldPage || attempt > 0) {
      try {
        const res = await runInSite(label, MARK_OLD_PAGE, PROBE_MS);
        marked = true;
        if (typeof res === 'string') prevHref = res;
      } catch (err: unknown) {
        if (err instanceof HostError && err.code === 'ECLOSED') throw err;
      }
    }
    await go(attempt);
    if (hasOldPage && !marked) await wait(400);
    const giveUpAt = Date.now() + ATTEMPT_MS;
    // 新页面停下来一秒还没到，说明这次跳转被顶掉了，重开
    for (let still = 0; still < 10 && Date.now() < giveUpAt; ) {
      const state = await probe(label);
      const freshContext =
        state !== null && (marked ? !state.old : !hasOldPage || (prevHref ? state.href !== prevHref : true));
      const settled = state !== null && freshContext && state.ready;
      if (settled) moved = true;
      // 番茄打开写作页后会自己跳到带草稿号的地址，所以只比开头
      if (settled && state.href.startsWith(target)) return;
      still = settled ? still + 1 : 0;
      await wait(100);
    }
  }
  // 停在别的地址（比如要重新登录）不在这里报，后面读不到作品时会说清楚
  if (!moved) throw new Error('番茄页面没有打开，请检查网络后再点一次发布');
}

export interface SitePageOptions {
  readonly label: string;
  readonly profile: string;
  readonly allowedHosts: readonly string[];
  readonly title: string;
}

/** 开一个由脚本驱动的窗口。冒烟检查拿本机测试页走的也是这一套 */
export function openSitePage({ label, profile, allowedHosts, title }: SitePageOptions): FanqiePage {
  let opened = false;
  // 上次发布失败时留着给作者看的窗口，这次发布前关掉
  const openFresh = async (url: string): Promise<void> => {
    await closeSite(label);
    await openSite({ label, profile, url, allowedHosts, title, width: 1280, height: 860 });
  };
  return {
    load: async (url) => {
      const first = !opened;
      opened = true;
      const go = (attempt: number): Promise<void> => (first && attempt === 0 ? openFresh(url) : navigateSite(label, url));
      await openAt(label, url, go, !first).catch(explain);
    },
    run: (script) => runInSite(label, script, STEP_TIMEOUT_MS).catch(explain),
    stopped: (reason) => {
      const stoppedTitle = `已停下：${reason.slice(0, 60)} · 关掉窗口，回软件再点一次发布就会接着发`;
      void setSiteTitle(label, stoppedTitle).catch(() => undefined);
    },
    close: () => {
      void closeSite(label).catch(() => undefined);
    },
  };
}

export function openTauriFanqiePage(): FanqiePage {
  return openSitePage({
    label: 'site-fanqie-publish',
    profile: PORTAL_PROFILE,
    allowedHosts: CREATOR_PLATFORMS.fanqie.allowedDomains,
    title: '正在发布到番茄 · 关掉这个窗口就会停止',
  });
}
