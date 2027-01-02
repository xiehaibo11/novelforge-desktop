// 冒烟检查：只有带 NOVELFORGE_SMOKE_TEST=1 启动时才跑。在真实的系统网页内核里把每条 Rust 通路走一遍，
// 结果交回 Rust 打印 [SMOKE_OK] / [SMOKE_FAIL] 并退出。单元测试测不到的「字节怎么过桥」只有这里能验。
import { getPlatform } from '../../../main/platform';
import { checkCardPng } from './hosts/htmlToPngSmoke';
import { checkSiteWindows } from './hosts/smokeSites';
import { call } from './invoke';
import { checkCsp, checkLocalMedia, checkNavigationGuard } from './smokeShell';

export interface SmokeInfo {
  readonly desktopOnly: boolean;
  /** Rust 临时起的本地服务：分块返回一段中文，其中一个汉字被切在两块之间 */
  readonly streamUrl: string;
  readonly streamText: string;
}

export async function readSmokeInfo(): Promise<SmokeInfo | null> {
  return call<SmokeInfo | null>('smoke_info');
}

const SAMPLE = '第一章：夜雨敲窗。“你来了。”她说——😀';

async function checkFiles(): Promise<void> {
  const { fs, env } = getPlatform();
  const target = `${env.dataDir}/smoke/中文 文件名.json`;
  await fs.writeAtomic(target, SAMPLE);
  if ((await fs.readText(target)) !== SAMPLE) throw new Error('文件读回的内容和写入的不一样');
  const names = await fs.readDir(`${env.dataDir}/smoke`);
  if (names.length !== 1) throw new Error(`原子写入后目录里应只有 1 个文件，实际 ${names.join('、')}`);
  await fs.remove(`${env.dataDir}/smoke`, { recursive: true });
  const missing = await fs.readText(target).then(
    () => 'no-error',
    (err: unknown) => (err as { code?: string }).code ?? 'no-code',
  );
  if (missing !== 'ENOENT') throw new Error(`读不存在的文件应报 ENOENT，实际 ${missing}`);
  const outside = await fs.readText('/etc/hosts').then(
    () => 'no-error',
    (err: unknown) => (err as { code?: string }).code ?? 'no-code',
  );
  if (outside !== 'ESCOPE') throw new Error(`读范围外的文件应报 ESCOPE，实际 ${outside}`);
}

async function checkProcess(): Promise<void> {
  const chunks: string[] = [];
  const result = await getPlatform().process.run('/usr/bin/which', ['which'], {
    timeoutMs: 5000,
    onStdout: (text) => chunks.push(text),
  });
  if (result.code !== 0 || !result.stdout.includes('which')) {
    throw new Error(`运行命令行失败：code=${String(result.code)} stdout=${result.stdout}`);
  }
  if (chunks.join('') !== result.stdout) throw new Error('流式输出和最终输出不一致');
}

async function checkStream(info: SmokeInfo): Promise<void> {
  const response = await getPlatform().http.fetch(info.streamUrl, { headers: { 'User-Agent': 'nf-smoke' } });
  const reader = response.body?.getReader();
  if (!reader) throw new Error('联网返回里没有可流式读取的正文');
  const decoder = new TextDecoder();
  let text = '';
  let reads = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    reads += 1;
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  if (text !== info.streamText) throw new Error(`流式正文不一致：收到「${text}」`);
  if (reads < 2) throw new Error('正文是一次性到达的，没有流式');
}

/** 只报数量，不带书名和正文 */
async function checkWorkspace(): Promise<string> {
  const api = window.desktopApi;
  if (!api) throw new Error('window.desktopApi 不存在');
  const loaded = await api.loadWorkspace();
  if (!loaded.ok) throw new Error(`加载工作区失败：${loaded.error.message}`);
  if (!document.getElementById('root')?.hasChildNodes()) throw new Error('界面没有挂载');
  const words = loaded.data.projects.reduce((sum, book) => sum + book.totalWordCount, 0);
  return `${loaded.data.projects.length} 本书、当前书 ${loaded.data.chapters.length} 章、全库 ${words} 字`;
}

export async function runSmokeChecks(info: SmokeInfo): Promise<void> {
  const steps: readonly (readonly [string, () => Promise<string | void>])[] = info.desktopOnly ? [
    ['桌面交互', async () => (await import('./smokeDesktop')).checkDesktop()],
    ['文件', checkFiles],
    ['流式传输', () => checkStream(info)],
  ] : [
    // 放最前：策略配错时别的检查只会报出看不懂的失败
    ['安全策略', () => checkCsp(info.streamUrl)],
    ['文件', checkFiles],
    ['命令行', checkProcess],
    ['流式联网', () => checkStream(info)],
    ['工作区', checkWorkspace],
    ['分镜出图', checkCardPng],
    ['独立窗口', () => checkSiteWindows(info)],
    ['本地素材', checkLocalMedia],
    // 放最后：万一没拦住，页面会被换掉
    ['页面跳转', checkNavigationGuard],
  ];
  const passed: string[] = [];
  for (const [name, step] of steps) {
    try {
      const note = await step();
      passed.push(note ? `${name}（${note}）` : name);
    } catch (err: unknown) {
      await call('smoke_report', { ok: false, detail: `${name}：${err instanceof Error ? err.message : String(err)}` });
      return;
    }
  }
  await call('smoke_report', { ok: true, detail: passed.join('、') });
}
