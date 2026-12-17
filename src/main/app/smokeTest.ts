import { app } from 'electron';
import type { BrowserWindow } from 'electron';

interface SmokeCheckPayload {
  readonly mounted: boolean;
  readonly hasDesktopApi: boolean;
}

function isSmokeCheckPayload(value: unknown): value is SmokeCheckPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return typeof record.mounted === 'boolean' && typeof record.hasDesktopApi === 'boolean';
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function verifyRendererMounted(
  win: BrowserWindow,
  finish: (ok: boolean, message: string) => void,
): Promise<void> {
  const probeScript = `(() => {
    const root = document.getElementById('root');
    return {
      mounted: Boolean(root && root.innerHTML.trim().length > 0),
      hasDesktopApi: typeof window.desktopApi === 'object' && window.desktopApi !== null,
    };
  })()`;

  let lastPayload: SmokeCheckPayload = { mounted: false, hasDesktopApi: false };

  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (win.isDestroyed()) {
      finish(false, 'window destroyed before smoke verification completed');
      return;
    }
    try {
      const raw: unknown = await win.webContents.executeJavaScript(probeScript, true);
      if (isSmokeCheckPayload(raw)) {
        lastPayload = raw;
        if (lastPayload.mounted) {
          if (!lastPayload.hasDesktopApi) {
            finish(false, 'renderer mounted but window.desktopApi preload bridge is missing');
            return;
          }
          finish(true, 'renderer mounted');
          return;
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      finish(false, `executeJavaScript failed: ${msg}`);
      return;
    }
    await delay(150);
  }

  finish(
    false,
    `root element stayed empty (hasDesktopApi=${String(lastPayload.hasDesktopApi)})`,
  );
}

export function attachSmokeTestHooks(win: BrowserWindow): void {
  let finished = false;
  const timeoutHandle = setTimeout(() => {
    finish(false, 'timeout waiting for renderer mount');
  }, 15000);

  const finish = (ok: boolean, message: string): void => {
    if (finished) {
      return;
    }
    finished = true;
    clearTimeout(timeoutHandle);
    if (ok) {
      console.log(`[SMOKE_OK] ${message}`);
    } else {
      console.error(`[SMOKE_FAIL] ${message}`);
    }
    if (!win.isDestroyed()) {
      win.destroy();
    }
    app.exit(ok ? 0 : 1);
  };

  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
    finish(false, `did-fail-load (${errorCode}): ${errorDescription}`);
  });

  win.webContents.on('render-process-gone', (_event, details) => {
    finish(false, `render-process-gone: ${details.reason}`);
  });

  win.webContents.once('did-finish-load', () => {
    void verifyRendererMounted(win, finish);
  });
}
