// 冒烟检查里系统外壳的几项：安全策略（CSP）确实在管事、又没拦住 Tauri 自己的通路；本地素材只读得到 video-studio；主窗口跳不出应用页面。
import { convertFileSrc } from '@tauri-apps/api/core';
import { getPlatform } from '../../../main/platform';
import { localMediaUrl } from './media';

const WAIT_MS = 3000;

/** @param httpUrl 冒烟服务的地址：img-src 不允许 http，从它那里加载图片必须被拦下 */
export async function checkCsp(httpUrl: string): Promise<string> {
  const violations: SecurityPolicyViolationEvent[] = [];
  const record = (event: SecurityPolicyViolationEvent): void => {
    violations.push(event);
  };
  document.addEventListener('securitypolicyviolation', record);
  try {
    // ipc: 被拦时 Tauri 会悄悄改走慢通路，别的检查看不出来，所以直接探一次：能收到回应（哪怕是报错）就是没被拦
    const reached = await fetch(convertFileSrc('nf_csp_probe', 'ipc'), { method: 'POST', body: '' }).then(
      () => true,
      () => false,
    );
    if (!reached) throw new Error('Tauri 的 ipc: 通路走不通，多半是被安全策略拦了');

    const blocked = new URL('/csp-probe.png', httpUrl);
    new Image().src = blocked.href;
    const caught = (): boolean =>
      violations.some((event) => event.effectiveDirective === 'img-src' && event.blockedURI.startsWith(blocked.origin));
    // 违规事件是异步派发的
    for (const deadline = Date.now() + WAIT_MS; !caught() && Date.now() < deadline; ) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (!caught()) throw new Error('从 http 地址加载图片没有被拦下，安全策略没有生效');
    const wrong = violations.find((event) => event.effectiveDirective !== 'img-src');
    if (wrong) throw new Error(`安全策略拦了不该拦的：${wrong.effectiveDirective} ${wrong.blockedURI}`);
  } finally {
    document.removeEventListener('securitypolicyviolation', record);
  }
  return '已生效';
}

async function statusOf(url: string): Promise<number> {
  return fetch(url).then(
    (response) => response.status,
    () => 0,
  );
}

export async function checkLocalMedia(): Promise<void> {
  const { fs, env } = getPlatform();
  const insideDir = `${env.dataDir}/video-studio/smoke`;
  const inside = `${insideDir}/片段 1.bin`;
  const outside = `${env.dataDir}/smoke-outside.bin`;
  const bytes = Uint8Array.from({ length: 64 }, (_, index) => index);
  await fs.write(inside, bytes);
  await fs.write(outside, bytes);
  try {
    const url = localMediaUrl(inside);
    if (!url) throw new Error('拿不到本地素材的地址');
    // 视频播放器是按范围取数据的；?v= 是界面用来刷新缓存的查询串，不能影响取文件
    const ranged = await fetch(`${url}?v=1`, { headers: { Range: 'bytes=10-19' } });
    const got = new Uint8Array(await ranged.arrayBuffer());
    if (ranged.status !== 206 || got.length !== 10 || got.some((value, index) => value !== 10 + index)) {
      throw new Error(`按范围读素材应得 206 和第 10–19 字节，实际 ${ranged.status}、${got.length} 字节`);
    }
    const refused = await statusOf(convertFileSrc(outside));
    if (refused !== 403) throw new Error(`video-studio 之外的文件应被拒绝（403），实际 ${refused}`);
    const escaped = await statusOf(convertFileSrc(`${insideDir}/../../smoke-outside.bin`));
    if (escaped !== 403) throw new Error(`用 .. 绕出 video-studio 应被拒绝（403），实际 ${escaped}`);
  } finally {
    await fs.remove(insideDir, { recursive: true });
    await fs.remove(outside);
  }
}

/** 主窗口不许跳去别的页面。没拦住的话这一页会被换掉、回报不了，冒烟检查以超时失败；拦住时 Rust 会打一行「拦下主窗口的页面跳转」 */
export async function checkNavigationGuard(): Promise<void> {
  window.location.assign('tauri://nf-nav-probe/');
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
