/** 一张双行标题的目录卡 112px，卡间留 8px。与浏览器缩放一起使用 CSS 像素。 */
export const RAIL_STRIDE = 120;
const BUFFER = 6;

export interface RailWindow {
  readonly start: number;
  readonly end: number;
}

export function railWindow(count: number, scrollTop: number, height: number): RailWindow {
  const top = Math.max(0, Math.min(scrollTop, count * RAIL_STRIDE - height));
  const first = Math.floor(top / RAIL_STRIDE);
  return {
    start: Math.max(0, first - BUFFER),
    end: Math.min(count, Math.ceil((top + height) / RAIL_STRIDE) + BUFFER),
  };
}

export function revealTop(index: number, top: number, height: number): number {
  const start = index * RAIL_STRIDE;
  if (start < top) return start;
  return Math.max(top, start + RAIL_STRIDE - height);
}
