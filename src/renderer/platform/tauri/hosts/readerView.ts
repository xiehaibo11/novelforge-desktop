// 番茄阅读器：开成一个独立窗口，登录态存在自己的会话里。界面给的位置和大小用不上。
import type { ReaderViewHost } from '../../../../main/core';
import {
  buildFanqieAuthStatus,
  clearedFanqieAuthStatus,
  FANQIE_READER_DOMAINS,
  isAllowedFanqieUrl,
} from '../../../../main/services/fanqie/readerSession';
import { clearSiteProfile, closeSite, openSite, reloadSite, sessionFetch, siteCookies } from './siteWindow';

const LABEL = 'site-reader';
const PROFILE = 'fanqie-reader';

export const tauriReaderView: ReaderViewHost = {
  async open(url) {
    const target = isAllowedFanqieUrl(url);
    if (!target) throw new Error('仅允许在应用内加载番茄小说官网（https://fanqienovel.com）正版页面');
    try {
      await openSite({
        label: LABEL,
        profile: PROFILE,
        url: target,
        allowedHosts: FANQIE_READER_DOMAINS,
        title: '番茄小说 · 正版阅读',
        width: 1100,
        height: 820,
        followPopups: true,
      });
    } catch (err: unknown) {
      throw new Error(`加载番茄阅读页失败：${err instanceof Error ? err.message : String(err)}`);
    }
    return target;
  },
  resize: () => undefined,
  reload: () => reloadSite(LABEL),
  close: () => closeSite(LABEL),
  async getAuthStatus() {
    return buildFanqieAuthStatus(await siteCookies(PROFILE));
  },
  async clearAuthSession() {
    await closeSite(LABEL);
    if ((await clearSiteProfile(PROFILE)) > 0) throw new Error('番茄登录态没有清干净，请再点一次退出');
    return clearedFanqieAuthStatus();
  },
  async fetchWithSession(url, init) {
    const target = isAllowedFanqieUrl(url);
    if (!target) throw new Error('带登录态的请求只能发给番茄小说官网');
    return sessionFetch(PROFILE, target, init);
  },
};
