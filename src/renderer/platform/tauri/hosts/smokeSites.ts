// 独立窗口的冒烟检查：对着 Rust 起的本机测试页，把开窗、拦截跳转、跑脚本、cookie 和带登录态抓取各走一遍。
// 只连 127.0.0.1，用单独的 smoke 会话，碰不到真实的番茄登录态。
import { tauriHttp } from '../http';
import { HostError } from '../invoke';
import { openSitePage } from './fanqiePage';
import {
  clearSiteProfile,
  closeSite,
  deleteSiteCookies,
  navigateSite,
  openSite,
  reloadSite,
  runInSite,
  sessionFetch,
  siteCookies,
  siteUrl,
} from './siteWindow';

const LABEL = 'site-smoke';
const PROFILE = 'smoke';
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const run = (script: string, timeoutMs = 10_000): Promise<unknown> => runInSite(LABEL, script, timeoutMs);

function check(ok: boolean, what: string): void {
  if (!ok) throw new Error(what);
}

async function expectCode(task: Promise<unknown>, code: string, what: string): Promise<HostError> {
  const outcome = await task.then(
    () => null,
    (err: unknown) => err,
  );
  if (outcome instanceof HostError && outcome.code === code) return outcome;
  const got = outcome instanceof HostError ? `${outcome.code} ${outcome.message}` : String(outcome ?? '成功');
  throw new Error(`${what}：应报 ${code}，实际 ${got}`);
}

/** 会话里该随这个网址发出的 cookie，写成「名=值」的集合 */
async function cookiePairs(url: string): Promise<Set<string>> {
  return new Set((await siteCookies(PROFILE, url)).map((c) => `${c.name}=${c.value}`));
}

/** 发布窗口那套「等页面真的换过去」的逻辑，用同一份代码对着测试页走一遍 */
async function checkPublishPage(base: string): Promise<boolean> {
  const page = openSitePage({ label: LABEL, profile: PROFILE, allowedHosts: [], title: '冒烟' });
  const search = (): Promise<unknown> => page.run('(() => location.search)()');
  await page.load(`${base}/page?v=one`);
  check((await search()) === '?v=one', '发布窗口第一次打开没有到位');
  await page.load(`${base}/page?v=two`);
  check((await search()) === '?v=two', '发布窗口换页没有到位');
  // 学番茄提交后自己跳走：我们正往新页面去（它回得慢），旧页面的脚本又把窗口带去别处，必须重开直到真的到位
  await page.run("(() => { setTimeout(() => { location.href = '/cookie'; }, 150); return true; })()");
  const startedAt = Date.now();
  await page.load(`${base}/page?v=three&slow=1`);
  check((await search()) === '?v=three&slow=1', '页面自己跳走后，发布窗口没有重新回到要去的页面');
  // 重开之前要先看到页面停在别处满一秒；机器太忙时页面可能抢先跳完，那就走不到重开这一步
  const retried = Date.now() - startedAt >= 1000;
  page.close();
  await closeSite(LABEL);
  const afterClose = await page.load(`${base}/page?v=four`).then(
    () => '成功',
    (err: unknown) => (err instanceof Error ? err.message : String(err)),
  );
  check(afterClose === '发布窗口已关闭，后面的章节没有发', `窗口关掉后应停止发布，实际：${afterClose}`);
  return retried;
}

export async function checkSiteWindows(info: { readonly streamUrl: string }): Promise<string> {
  const base = info.streamUrl.replace(/\/stream$/, '');
  // 同一个本机服务换个名字就不在名单里了：拦不住时也只会连到本机，不会碰外网
  const outside = `${base.replace('127.0.0.1', 'localhost')}/page`;
  const echoUrl = `${base}/cookie`;
  const outsideHits = async (): Promise<number> => Number(await (await tauriHttp.fetch(`${base}/outside-hits`)).text());
  const token = String(Date.now());
  const spec = { label: LABEL, profile: PROFILE, allowedHosts: [], title: '冒烟', width: 480, height: 320, followPopups: true };

  await closeSite(LABEL);
  check((await clearSiteProfile(PROFILE)) === 0, '清空会话后还剩 cookie');
  check((await siteCookies(PROFILE)).length === 0, '上一轮的 cookie 没清掉');

  await expectCode(openSite({ ...spec, url: outside }), 'ESCOPE', '打开名单外的网址');
  await expectCode(openSite({ ...spec, label: 'main', url: `${base}/page` }), 'ESCOPE', '冒用主窗口的名字');
  await openSite({ ...spec, url: `${base}/page?v=${token}` });

  const sync = (await run(
    "(() => ({ title: document.title, sum: 1 + 1, gesture: navigator.userActivation ? navigator.userActivation.isActive : null }))()",
  )) as { title?: string; sum?: number; gesture?: boolean | null };
  check(sync.title === '冒烟页' && sync.sum === 2, `同步脚本的结果不对：${JSON.stringify(sync)}`);
  check((await run('(() => undefined)()')) === null, '没有返回值的脚本应得到 null');

  // 远程页面绝不能调到软件的命令（这里试的是能读出 cookie 的那条）
  const ipc = await run(`(() => {
    const internals = window.__TAURI_INTERNALS__;
    if (!internals || typeof internals.invoke !== 'function') return '没有通道';
    const asked = internals.invoke('window_cookies', { profile: 'smoke' }).then(() => '放行了', () => '被拒');
    return Promise.race([asked, new Promise((resolve) => setTimeout(() => resolve('没回音'), 3000))]);
  })()`);
  check(ipc === '没有通道' || ipc === '被拒' || ipc === '没回音', `远程页面调到了软件的命令：${String(ipc)}`);

  const startedAt = Date.now();
  const late = await run("new Promise((resolve) => setTimeout(() => resolve('晚到'), 300));");
  check(late === '晚到' && Date.now() - startedAt >= 290, `异步脚本没有等到结果：${String(late)}`);

  const thrown = await expectCode(run("(() => { throw new Error('故意出错'); })()"), 'ESCRIPT', '脚本抛错');
  check(thrown.message === '故意出错', `脚本的报错没有带回来：${thrown.message}`);
  const rejected = await expectCode(run("(async () => { throw new Error('异步出错'); })()"), 'ESCRIPT', '脚本异步失败');
  check(rejected.message === '异步出错', `异步报错没有带回来：${rejected.message}`);
  await expectCode(run('(() => {'), 'ESCRIPT', '语法错误的脚本');

  // 先证明名单外的地址本来连得上、测试服务也数得到，后面「一次都没多」才算数
  const reachable = await run(`fetch(${JSON.stringify(outside)}, { mode: 'no-cors' }).then(() => true, () => false)`);
  check(reachable === true && (await outsideHits()) === 1, '名单外的测试地址连不上，拦截检查做不了');
  // 页面自己跳、服务器重定向、内嵌框架，三条路都不许出名单；名单内的内嵌框架照常加载
  await run(`(() => { window.__nfStay = 1; location.href = ${JSON.stringify(outside)}; return true; })()`);
  await wait(500);
  await navigateSite(LABEL, `${base}/away`);
  await wait(500);
  const framed = await run(`new Promise((resolve) => {
    const inside = document.createElement('iframe');
    inside.onload = () => resolve(inside.contentDocument ? inside.contentDocument.body.textContent : '读不到');
    inside.src = '/cookie';
    const away = document.createElement('iframe');
    away.src = ${JSON.stringify(outside)};
    document.body.append(away, inside);
  })`);
  check(typeof framed === 'string' && framed.includes('nf_page='), `名单内的内嵌框架没加载：${String(framed)}`);
  await wait(500);
  const stayed = (await run('(() => ({ host: location.hostname, same: window.__nfStay === 1 }))()')) as {
    host?: string;
    same?: boolean;
  };
  check(stayed.host === '127.0.0.1' && stayed.same === true, `页面跳到了名单外：${JSON.stringify(stayed)}`);
  check((await outsideHits()) === 1, '有跳转出了名单（页面自己跳、重定向或内嵌框架）');
  await expectCode(navigateSite(LABEL, outside), 'ESCOPE', '跳到名单外的网址');

  const want = [`nf_page=${token}`, 'nf_http=only'];
  const seen = await cookiePairs(echoUrl);
  check(want.every((pair) => seen.has(pair)), `cookie 没读全：读到 ${seen.size} 条`);
  const echoed = await (await sessionFetch(PROFILE, echoUrl)).text();
  check(want.every((pair) => echoed.includes(pair)), '带登录态的请求没有把 cookie 发出去');

  await run('(() => { window.__nfMark = 1; return true; })()');
  await reloadSite(LABEL);
  let reloaded = false;
  for (const giveUpAt = Date.now() + 10_000; !reloaded && Date.now() < giveUpAt; ) {
    await wait(100);
    const fresh = "(() => window.__nfMark !== 1 && document.readyState === 'complete')()";
    reloaded = (await run(fresh, 2000).catch(() => false)) === true;
  }
  check(reloaded, '刷新后页面没有重新加载');

  // 页面想开新窗口：名单外的不理，名单内的改在本窗口打开
  await run(`(() => { window.open(${JSON.stringify(outside)}); window.open(${JSON.stringify(`${base}/page?v=popup`)}); return true; })()`);
  let followed = false;
  for (const giveUpAt = Date.now() + 10_000; !followed && Date.now() < giveUpAt; ) {
    await wait(100);
    followed = (await run("(() => location.search === '?v=popup')()", 2000).catch(() => false)) === true;
  }
  check(followed && (await outsideHits()) === 1, '页面开新窗口的处理不对');

  // 脚本还在等，页面就跳走了：必须马上以「被跳转冲掉」结束，而不是等到超时
  const cut = expectCode(
    run('new Promise((resolve) => setTimeout(resolve, 60000))', 30_000),
    'ENAVIGATED',
    '脚本跑到一半页面跳走',
  );
  await wait(300);
  await navigateSite(LABEL, `${base}/page?v=second`);
  await cut;

  await closeSite(LABEL);
  check((await siteUrl(LABEL)) === null, '窗口没有关掉');
  await expectCode(run('1', 1000), 'ECLOSED', '窗口关掉后跑脚本');

  // 窗口关了，登录态还在：带登录态抓目录靠的就是这个
  const afterClose = await (await sessionFetch(PROFILE, echoUrl)).text();
  check(afterClose.includes('nf_page=second') && afterClose.includes('nf_http=only'), '窗口关掉后带不出登录态');

  const retried = await checkPublishPage(base);
  check((await outsideHits()) === 1, '检查结束时发现有请求出了名单');

  check((await deleteSiteCookies(PROFILE, ['127.0.0.1'])) === 0, '按域名删 cookie 后还有剩');
  check((await siteCookies(PROFILE)).length === 0, '删完 cookie 还能读到');
  const gesture = sync.gesture === true ? '是' : sync.gesture === false ? '否' : '未知';
  return `远程页面调命令：${String(ipc)}；脚本带用户手势：${gesture}；换页被顶掉后重开：${retried ? '是' : '这次没碰上'}`;
}
