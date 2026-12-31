// 出图的冒烟检查：用真实的卡片模板和中文内容各出一张图，核对尺寸、内容和透明度，并存到书稿目录下供人看。
import { DRAMA_ASPECT_DIMENSIONS } from '@shared/comfyuiPresets';
import type { DramaEpisode, DramaShot } from '@shared/types';
import { getPlatform } from '../../../../main/platform';
import { buildStoryboardCardHtml, buildSubtitleOverlayHtml } from '../../../../main/services/videoDrama/htmlCards';
import { tauriHtmlToPng } from './htmlToPng';

const SHOT: DramaShot = {
  id: 'smoke-shot',
  shotNo: 3,
  title: '雨夜对峙：她终于说出那句话',
  sceneLocation: '旧城区·天台',
  characters: ['林晚', '顾沉舟', '神秘老者'],
  cameraMotion: 'zoom-in',
  durationSec: 4,
  speaker: '林晚',
  narration: '“你来了。”她没有回头，雨水顺着发梢往下滴——这一次，谁也别想再骗她。',
  visualPromptZh: '暴雨中的天台，霓虹灯在积水里碎成一片，女主背对镜头站在栏杆边，男主撑着黑伞从楼梯口走出，远处是整座城市的灯火。',
  visualPromptEn: 'rainy rooftop at night, neon reflections on wet ground, woman facing away at the railing, man with a black umbrella',
  negativePrompt: '',
  seed: 1,
  status: 'pending',
};

const EPISODE: DramaEpisode = {
  id: 'smoke-episode',
  projectId: 'smoke',
  title: '第一集：重生之夜',
  hookLine: '',
  aspectRatio: '9:16',
  visualStyle: 'cinematic-live',
  renderEngine: 'local-storyboard',
  characterBible: [],
  shots: [SHOT, SHOT, SHOT, SHOT, SHOT, SHOT],
  totalDurationSec: 24,
  createdAt: '',
  updatedAt: '',
};

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function assertPngSize(png: Uint8Array, width: number, height: number, what: string): void {
  if (!PNG_SIGNATURE.every((byte, i) => png[i] === byte)) throw new Error(`${what}不是 PNG`);
  // IHDR 紧跟在签名和块头之后：第 16 字节起是宽，第 20 字节起是高
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const actual = `${view.getUint32(16)}×${view.getUint32(20)}`;
  if (actual !== `${width}×${height}`) throw new Error(`${what}尺寸应为 ${width}×${height}，实际 ${actual}`);
}

/** 把导出的 PNG 重新解码成像素，查的是文件本身而不是出图时用的那块画布 */
async function decodePixels(png: Uint8Array, width: number, height: number): Promise<Uint8ClampedArray> {
  const bitmap = await createImageBitmap(new Blob([png.slice()], { type: 'image/png' }));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建画布');
  ctx.drawImage(bitmap, 0, 0);
  return ctx.getImageData(0, 0, width, height).data;
}

export async function checkCardPng(): Promise<string> {
  const { fs, env } = getPlatform();
  const { videoWidth: width, videoHeight: height } = DRAMA_ASPECT_DIMENSIONS[EPISODE.aspectRatio];
  const startedAt = performance.now();

  const card = await tauriHtmlToPng({ html: buildStoryboardCardHtml(EPISODE, SHOT, width, height), width, height });
  assertPngSize(card, width, height, '分镜卡片');
  const cardPixels = await decodePixels(card, width, height);
  const colours = new Set<number>();
  for (let i = 0; i < cardPixels.length; i += 4 * 997) {
    colours.add((cardPixels[i] << 16) | (cardPixels[i + 1] << 8) | cardPixels[i + 2]);
  }
  if (colours.size < 20) throw new Error(`分镜卡片几乎是纯色（只有 ${colours.size} 种颜色），内容没画出来`);

  const subtitle = await tauriHtmlToPng({
    html: buildSubtitleOverlayHtml(SHOT, width, height),
    width,
    height,
    transparent: true,
  });
  assertPngSize(subtitle, width, height, '字幕');
  const subPixels = await decodePixels(subtitle, width, height);
  if (subPixels[3] !== 0) throw new Error(`字幕左上角应全透明，实际 alpha=${subPixels[3]}`);
  let inked = 0;
  for (let i = 3; i < subPixels.length; i += 4) {
    if (subPixels[i] > 0) inked += 1;
  }
  if (inked === 0) throw new Error('字幕整张全透明，文字没画出来');

  const perImageMs = Math.round((performance.now() - startedAt) / 2);

  // 控制字符和被截掉一半的表情符号不能让出图失败
  const odd = `<body style="margin:0;color:#fff">夜\u000b${'😀'.slice(0, 1)}雨</body>`;
  assertPngSize(await tauriHtmlToPng({ html: odd, width: 64, height: 32 }), 64, 32, '含异常字符的卡片');

  await fs.write(`${env.dataDir}/smoke-video/card.png`, card);
  await fs.write(`${env.dataDir}/smoke-video/subtitle.png`, subtitle);
  return `${width}×${height}，每张约 ${perImageMs} 毫秒`;
}
