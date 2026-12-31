import { describe, expect, it } from 'vitest';
import { CREATOR_PLATFORMS } from '@shared/constants';
import {
  buildFanqieAuthStatus,
  clearedFanqieAuthStatus,
  FANQIE_READER_DOMAINS,
  isAllowedFanqieUrl,
} from '../../src/main/services/fanqie/readerSession';
import { isAllowedCreatorPortalUrl, matchesDomainList } from '../../src/main/services/publish/creatorPortalAllowlist';
import {
  buildCreatorAuthStatus,
  isPlatformCookie,
  loggedOutCreatorStatus,
} from '../../src/main/services/publish/creatorPortalAuth';

const cookie = (name: string, value: string, domain: string): { name: string; value: string; domain: string } => ({
  name,
  value,
  domain,
});

describe('番茄阅读器的放行规则和登录判断', () => {
  it('只放行番茄官网的 HTTPS 页面，长得像的域名不算', () => {
    expect(isAllowedFanqieUrl(' https://fanqienovel.com/page/123 ')).toBe('https://fanqienovel.com/page/123');
    expect(isAllowedFanqieUrl('https://www.FanqieNovel.com/reader/1')).toBe('https://www.fanqienovel.com/reader/1');
    for (const blocked of [
      'http://fanqienovel.com/',
      'https://evil-fanqienovel.com/',
      'https://fanqienovel.com.evil.org/',
      'https://fanqienovel.com@evil.org/',
      'javascript:alert(1)',
      '不是网址',
    ]) {
      expect(isAllowedFanqieUrl(blocked), blocked).toBeNull();
    }
    // 交给宿主拦跳转的名单必须和上面是同一个范围
    expect(matchesDomainList('www.fanqienovel.com', FANQIE_READER_DOMAINS)).toBe(true);
    expect(matchesDomainList('evil-fanqienovel.com', FANQIE_READER_DOMAINS)).toBe(false);
  });

  it('有带值的登录 cookie 才算已登录，只数番茄域名下的', () => {
    const loggedIn = buildFanqieAuthStatus([
      cookie('sessionid', 'abc', '.fanqienovel.com'),
      cookie('ttwid', 'x', 'fanqienovel.com'),
      cookie('sessionid', 'abc', 'evil-fanqienovel.com'),
    ]);
    expect(loggedIn.loggedIn).toBe(true);
    expect(loggedIn.cookieCount).toBe(2);
    expect(loggedIn.note).toContain('已持久化保存');

    const emptyValue = buildFanqieAuthStatus([cookie('sessionid', '  ', 'fanqienovel.com')]);
    expect(emptyValue.loggedIn).toBe(false);
    const elsewhere = buildFanqieAuthStatus([cookie('sessionid', 'abc', 'example.com')]);
    expect(elsewhere).toMatchObject({ loggedIn: false, cookieCount: 0 });
    expect(elsewhere.note).toContain('尚未登录');
    expect(clearedFanqieAuthStatus()).toMatchObject({ loggedIn: false, cookieCount: 0 });
  });
});

describe('作家后台的放行规则和登录判断', () => {
  it('跳转、重定向和 iframe 用的是同一份域名名单：名单外一律不放行', () => {
    expect(isAllowedCreatorPortalUrl('fanqie', CREATOR_PLATFORMS.fanqie.url)).not.toBeNull();
    expect(isAllowedCreatorPortalUrl('fanqie', 'https://evil.example.org/')).toBeNull();
    expect(isAllowedCreatorPortalUrl('fanqie', 'https://evil.example.org/frame')).toBeNull();
    for (const domain of CREATOR_PLATFORMS.fanqie.allowedDomains) {
      expect(isAllowedCreatorPortalUrl('fanqie', `https://${domain}/`), domain).toBe(`https://${domain}/`);
      expect(isAllowedCreatorPortalUrl('fanqie', `https://${domain}.evil.org/`), domain).toBeNull();
    }
    expect(isAllowedCreatorPortalUrl('fanqie', 'https://evil-fanqienovel.com/')).toBeNull();
  });

  it('只看该平台自有登录域下的 cookie，窗口开着这个平台时才带当前网址', () => {
    const own = CREATOR_PLATFORMS.fanqie.authCookieDomains[0];
    const cookies = [cookie('sessionid', 'abc', `.${own}`), cookie('theme', 'dark', own), cookie('token', 't', 'example.com')];
    expect(isPlatformCookie('fanqie', cookies[0])).toBe(true);
    expect(isPlatformCookie('fanqie', cookies[2])).toBe(false);

    const status = buildCreatorAuthStatus('fanqie', cookies, 'https://fanqienovel.com/main/writer/');
    expect(status).toMatchObject({ platform: 'fanqie', loggedIn: true, cookieCount: 2 });
    expect(status.currentUrl).toBe('https://fanqienovel.com/main/writer/');
    expect(status.summary).toContain('已扫码登录');

    const out = buildCreatorAuthStatus('fanqie', [cookie('sessionid', '', own), cookie('token', 't', 'example.com')]);
    expect(out).toMatchObject({ loggedIn: false, cookieCount: 1 });
    expect('currentUrl' in out).toBe(false);
    expect(out.summary).toContain('未登录');
    expect(loggedOutCreatorStatus('fanqie')).toMatchObject({ platform: 'fanqie', loggedIn: false, cookieCount: 0 });
  });
});
