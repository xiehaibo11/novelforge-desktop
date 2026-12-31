// 给界面截图自查用：用本机的 Chrome 无头模式打开页面，按顺序执行动作并截图。不需要安装任何依赖。
//
//   npx vite --port 5199 &                       # 先起开发服务
//   node scripts/shot.mjs 'http://localhost:5199/?demo' \
//     text:写作 wait:600 theme:obsidian shot:/tmp/writer-dark.png \
//     click:'[aria-label="签约体检"]' shot:/tmp/signing.png
//
// 动作：text:<文字> 点第一个文字完全相同的按钮、标签页或链接；has:<文字> 点第一个包含这段文字的；
//       click:<CSS 选择器>；key:<Enter|Escape|Tab>；
//       wait:<毫秒>；theme:<主题名>；eval:<JS 表达式>；size:<宽x高>；shot:<输出路径>
// 注意：这是 Chrome 内核，正式环境是系统的 WebKit。版式和主题可以信，WebKit 专有的行为要在真窗口里看。
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DARK_THEMES = new Set(['twilight', 'obsidian']);
const [url, ...actions] = process.argv.slice(2);
if (!url || actions.length === 0) {
  console.error('用法：node scripts/shot.mjs <网址> <动作>...（见文件开头的说明）');
  process.exit(2);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = mkdtempSync(join(tmpdir(), 'nf-shot-'));
const port = 9300 + Math.floor(Math.random() * 600);
const chrome = spawn(
  CHROME,
  ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'],
  { stdio: 'ignore' },
);

async function pageSocketUrl() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = targets.find((target) => target.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome 还没起来
    }
    await sleep(200);
  }
  throw new Error('Chrome 没有启动成功');
}

async function main() {
  const socket = new WebSocket(await pageSocketUrl());
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error('连不上 Chrome 的调试端口'));
  });
  let nextId = 0;
  const pending = new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = (nextId += 1);
      pending.set(id, (message) => (message.error ? reject(new Error(`${method}: ${message.error.message}`)) : resolve(message.result)));
      socket.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(`页面里执行出错：${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
    return result.value;
  };
  const setSize = (width, height) =>
    send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false });

  await setSize(1440, 900);
  await send('Page.enable');
  await send('Page.navigate', { url });
  await sleep(1500);

  for (const action of actions) {
    const cut = action.indexOf(':');
    const [kind, value] = [action.slice(0, cut), action.slice(cut + 1)];
    if (kind === 'wait') await sleep(Number(value));
    else if (kind === 'size') await setSize(...value.split('x').map(Number));
    else if (kind === 'eval') await evaluate(value);
    else if (kind === 'theme') {
      await evaluate(
        `document.documentElement.dataset.theme=${JSON.stringify(value)};document.documentElement.dataset.themeMode='${DARK_THEMES.has(value) ? 'dark' : 'light'}'`,
      );
    } else if (kind === 'click' || kind === 'text' || kind === 'has') {
      const find =
        kind === 'click'
          ? `document.querySelector(${JSON.stringify(value)})`
          : `[...document.querySelectorAll('button,[role=tab],[role=menuitem],a')].find((el) => ${kind === 'text' ? 'el.textContent.trim() ===' : 'el.textContent.includes('}${JSON.stringify(value)}${kind === 'text' ? '' : ')'})`;
      const found = await evaluate(`(() => { const el = ${find}; if (!el) return false; el.click(); return true; })()`);
      if (!found) throw new Error(`页面上找不到：${action}`);
      await sleep(250);
    } else if (kind === 'key') {
      for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: value, code: value });
      await sleep(150);
    } else if (kind === 'shot') {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(value, Buffer.from(data, 'base64'));
      console.log(`已截图：${value}`);
    } else throw new Error(`不认识的动作：${action}`);
  }
  socket.close();
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => {
    chrome.kill();
    setTimeout(() => rmSync(profile, { recursive: true, force: true }), 300);
  });
