// 视频分镜卡片与字幕出图：把卡片 HTML 包进 SVG 的 foreignObject，当成图片画到画布上再导出 PNG。
// 画布的宽高就是像素数，所以不管屏幕是不是 Retina，出来的图都正好是 width × height。
import type { HtmlToPngRenderer } from '../../../../main/core';

/** 不透明卡片的底色，与旧版离屏窗口的背景色一致 */
const OPAQUE_BACKDROP = '#0f172a';

/** 整页 HTML 变成能嵌进 SVG 的 XHTML：SVG 里放不了 body，把它的样式挪到一个 div 上 */
function toXhtmlFragment(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.createElement('div');
  root.setAttribute('style', doc.body.getAttribute('style') ?? '');
  root.append(...Array.from(doc.body.childNodes));
  // XMLSerializer 会补上命名空间并把标签写成合法 XML（HTML 里不闭合的写法 SVG 解析不了）
  const xhtml = new XMLSerializer().serializeToString(root);
  // 大模型写的文字里偶尔有控制字符，截断还可能留下半个表情符号：XML 不收这些，一个字符就会让整张图出不来
  return xhtml.toWellFormed().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  try {
    await image.decode();
  } catch {
    throw new Error('分镜卡片无法转成图片');
  }
  return image;
}

export const tauriHtmlToPng: HtmlToPngRenderer = async ({ html, width, height, transparent }) => {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<foreignObject x="0" y="0" width="${width}" height="${height}">${toXhtmlFragment(html)}</foreignObject></svg>`;
  // 必须用 data: 地址：blob: 地址的 SVG 画上去后画布会被标记为跨域，导不出来
  const image = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('当前环境无法创建画布');
  }
  if (!transparent) {
    ctx.fillStyle = OPAQUE_BACKDROP;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(image, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) {
    throw new Error('画布导出 PNG 失败');
  }
  return new Uint8Array(await blob.arrayBuffer());
};
