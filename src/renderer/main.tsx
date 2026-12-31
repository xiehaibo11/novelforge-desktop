import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { bootDesktop } from './platform/boot';
import { call } from './platform/tauri/invoke';
import { runSmokeChecks } from './platform/tauri/smoke';
import './index.css';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root mount element #root not found in index.html');
}

/** 告诉 Rust 可以把窗口亮出来了。不在 Tauri 里时没有这个命令，失败不用管 */
function reportReady(): void {
  void call('app_ready').catch(() => undefined);
}

/** 第一屏画出来之后才报：窗口先藏着，免得作者看到一片空白 */
function ReadySignal(): null {
  useEffect(reportReady, []);
  return null;
}

bootDesktop().then(
  ({ smoke }) => {
    createRoot(rootEl).render(
      <StrictMode>
        <App />
        <ReadySignal />
      </StrictMode>,
    );
    if (smoke) {
      // 等界面真正挂上再查
      setTimeout(() => void runSmokeChecks(smoke), 800);
    }
  },
  (err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    // 底座没起来时界面什么都做不了：把原因直接写在窗口里，不留白屏
    rootEl.textContent = `启动失败：${message}`;
    reportReady();
    // 冒烟模式下要让 Rust 知道；平时这个命令什么都不做
    void call('smoke_report', { ok: false, detail: `启动：${message}` }).catch(() => undefined);
  },
);
