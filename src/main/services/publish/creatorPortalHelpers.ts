import type { BrowserWindow, Rectangle } from 'electron';
import type { ReaderBounds } from '../../../shared/types';

export function toClampedBounds(win: BrowserWindow, bounds: ReaderBounds): Rectangle {
  const zoom = win.webContents.getZoomFactor() || 1;
  const contentBounds = win.getContentBounds();
  const maxWidth = Math.max(200, contentBounds.width);
  const maxHeight = Math.max(200, contentBounds.height);

  const x = Math.max(0, Math.min(maxWidth - 100, Math.round(bounds.x * zoom)));
  const y = Math.max(0, Math.min(maxHeight - 100, Math.round(bounds.y * zoom)));
  const width = Math.max(160, Math.min(maxWidth - x, Math.round(bounds.width * zoom)));
  const height = Math.max(160, Math.min(maxHeight - y, Math.round(bounds.height * zoom)));

  return { x, y, width, height };
}

/** 各平台作家后台按桌面宽屏设计（番茄内容区至少 1240），窄了右侧按钮会被切掉 */
const PORTAL_DESIGN_WIDTH = 1280;

/** 嵌入区不够宽时整页缩小，让后台完整显示；再小就看不清字了，所以有下限 */
export function fitPortalZoom(width: number): number {
  return Math.max(0.5, Math.min(1, width / PORTAL_DESIGN_WIDTH));
}

export function isAbortError(err: unknown): boolean {
  if (!(err instanceof Error)) {
    return false;
  }
  return err.message.includes('ERR_ABORTED') || err.message.includes('(-3)');
}
