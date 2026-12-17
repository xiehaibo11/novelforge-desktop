import { describe, expect, it, vi } from 'vitest';
import { CREATOR_PLATFORMS } from '@shared/constants';
import type { BrowserWindow } from 'electron';
import { CreatorPortalService } from '../../src/main/services/creatorPortalService';

type Handler = (event: { preventDefault: () => void; url: string }, url: string) => void;

const views: Array<{ handlers: Map<string, Handler> }> = [];

vi.mock('electron', () => ({
  session: { fromPartition: () => ({ flushStorageData: () => undefined }) },
  WebContentsView: class {
    public readonly handlers = new Map<string, Handler>();
    public readonly webContents = {
      isDestroyed: () => false,
      setWindowOpenHandler: () => undefined,
      on: (name: string, fn: Handler) => {
        this.handlers.set(name, fn);
      },
      loadURL: () => Promise.resolve(),
    };
    public setBackgroundColor(): void {}
    public setBounds(): void {}
    public constructor() {
      views.push(this);
    }
  },
}));

function fakeWindow(): BrowserWindow {
  return {
    isDestroyed: () => false,
    getContentBounds: () => ({ x: 0, y: 0, width: 1200, height: 800 }),
    contentView: { addChildView: () => undefined },
    on: () => undefined,
    webContents: {
      getZoomFactor: () => 1,
      on: () => undefined,
    },
  } as unknown as BrowserWindow;
}

describe('创作者门户导航白名单（E4）', () => {
  it('30x 重定向与 iframe 导航同样经过白名单校验', async () => {
    const service = new CreatorPortalService();
    await service.open(fakeWindow(), 'fanqie', { x: 0, y: 0, width: 800, height: 600 });
    const handlers = views[views.length - 1].handlers;
    const allowed = CREATOR_PLATFORMS.fanqie.url;

    for (const name of ['will-navigate', 'will-redirect']) {
      const blockEvent = { preventDefault: vi.fn(), url: 'https://evil.example.org/' };
      handlers.get(name)?.(blockEvent, 'https://evil.example.org/');
      expect(blockEvent.preventDefault, name).toHaveBeenCalled();

      const okEvent = { preventDefault: vi.fn(), url: allowed };
      handlers.get(name)?.(okEvent, allowed);
      expect(okEvent.preventDefault, name).not.toHaveBeenCalled();
    }

    const frameBlock = { preventDefault: vi.fn(), url: 'https://evil.example.org/frame' };
    handlers.get('will-frame-navigate')?.(frameBlock, frameBlock.url);
    expect(frameBlock.preventDefault).toHaveBeenCalled();
  });
});
