import { describe, expect, it, vi } from 'vitest';
import { CREATOR_PLATFORMS } from '@shared/constants';
import type { BrowserWindow } from 'electron';
import { CreatorPortalService } from '../../src/main/services/creatorPortalService';

type Handler = (event: { preventDefault: () => void; url: string }, url: string) => void;

const views: Array<{ handlers: Map<string, Handler>; zoom: number }> = [];

vi.mock('electron', () => ({
  session: { fromPartition: () => ({ flushStorageData: () => undefined }) },
  WebContentsView: class {
    public readonly handlers = new Map<string, Handler>();
    public zoom = 1;
    private width = 0;
    public readonly webContents = {
      isDestroyed: () => false,
      setWindowOpenHandler: () => undefined,
      on: (name: string, fn: Handler) => {
        this.handlers.set(name, fn);
      },
      loadURL: () => Promise.resolve(),
      setZoomFactor: (factor: number) => {
        this.zoom = factor;
      },
    };
    public setBackgroundColor(): void {}
    public setBounds(rect: { width: number }): void {
      this.width = rect.width;
    }
    public getBounds(): { width: number } {
      return { width: this.width };
    }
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

  it('番茄写作页放行离开，不会卡在页面里；别的平台不放行，免得丢稿', async () => {
    const service = new CreatorPortalService();
    for (const [platform, times] of [['fanqie', 1], ['qidian', 0]] as const) {
      await service.open(fakeWindow(), platform, { x: 0, y: 0, width: 800, height: 600 });
      const event = { preventDefault: vi.fn(), url: '' };
      views[views.length - 1].handlers.get('will-prevent-unload')?.(event, '');
      expect(event.preventDefault, platform).toHaveBeenCalledTimes(times);
    }
  });

  it('嵌入区不够宽时整页缩小，拉宽后恢复，跳转后重设缩放', async () => {
    const service = new CreatorPortalService();
    const win = fakeWindow();
    await service.open(win, 'fanqie', { x: 0, y: 0, width: 960, height: 600 });
    const view = views[views.length - 1];
    expect(view.zoom).toBeCloseTo(0.75);
    view.zoom = 1;
    view.handlers.get('did-navigate')?.({ preventDefault: () => undefined, url: '' }, '');
    expect(view.zoom).toBeCloseTo(0.75);
    service.resize(win, { x: 0, y: 0, width: 300, height: 600 });
    expect(view.zoom).toBe(0.5);
  });
});
