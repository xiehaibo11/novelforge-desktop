import type { DramaAspectRatio, DramaCameraMotion, DramaVisualStyle } from '../types';

export interface DramaVisualStyleMeta {
  readonly id: DramaVisualStyle;
  readonly label: string;
  readonly promptPrefixEn: string;
  readonly negativePrompt: string;
  readonly paletteBg: readonly [string, string];
  readonly accentHex: string;
}

export const DRAMA_VISUAL_STYLES: Readonly<Record<DramaVisualStyle, DramaVisualStyleMeta>> = {
  'cinematic-live': {
    id: 'cinematic-live',
    label: '电影实拍短剧',
    promptPrefixEn:
      'cinematic live-action Chinese drama still, 35mm anamorphic lens, dramatic volumetric rim lighting, ultra detailed skin texture, realistic costume fabric, moody color grading, 8k film grain, shallow depth of field',
    negativePrompt:
      'lowres, blurry, watermark, text, logo, extra fingers, deformed face, ugly, cartoon, 3d render, bad anatomy, oversaturated',
    paletteBg: ['#111827', '#1e293b'],
    accentHex: '#f59e0b',
  },
  'guofeng-anime': {
    id: 'guofeng-anime',
    label: '国风玄幻漫剧',
    promptPrefixEn:
      'masterpiece Chinese guofeng xianxia anime key visual, exquisite cel-shaded painting, flowing silk hanfu robes, glowing spiritual energy aura, dramatic cinematic lighting, donghua film quality, crisp lineart, vibrant contrast',
    negativePrompt:
      'lowres, bad anatomy, extra limbs, text, watermark, signature, blurry, messy lines, Western cartoon, photorealistic',
    paletteBg: ['#0f172a', '#1e1b4b'],
    accentHex: '#38bdf8',
  },
  'cyberpunk-3d': {
    id: 'cyberpunk-3d',
    label: '3D 赛博国漫',
    promptPrefixEn:
      'Unreal Engine 5 cinematic 3D Chinese animation render, neon holographic reflections, dramatic volumetric fog, sleek futuristic attire, ultra sharp subsurface scattering, epic dynamic camera angle',
    negativePrompt:
      'lowres, flat 2d, blurry, watermark, text, deformed hands, noisy artifacts, dull lighting',
    paletteBg: ['#090d16', '#172554'],
    accentHex: '#22d3ee',
  },
  'dark-suspense': {
    id: 'dark-suspense',
    label: '暗黑悬疑惊悚',
    promptPrefixEn:
      'dark atmospheric psychological thriller film shot, eerie chiaroscuro moonlight, misty corridor, cold desaturated teal and shadow tones, tense suspense framing, high contrast cinema still',
    negativePrompt:
      'bright cheerful, pastel colors, cartoon, lowres, watermark, text, deformed anatomy, blurry',
    paletteBg: ['#0c0a09', '#1c1917'],
    accentHex: '#ef4444',
  },
  'urban-romance': {
    id: 'urban-romance',
    label: '都市豪门甜虐',
    promptPrefixEn:
      'luxury modern Chinese urban drama cinematography, warm golden hour skyline, high-fashion tailored suit and dress, soft bokeh city lights, magazine editorial film look, expressive portrait',
    negativePrompt:
      'lowres, ugly, deformed face, ancient costume, watermark, text, blurry, bad lighting',
    paletteBg: ['#1f1625', '#3b1d36'],
    accentHex: '#fb7185',
  },
};

export interface AspectDimensions {
  readonly label: string;
  readonly shortLabel: string;
  readonly renderWidth: number;
  readonly renderHeight: number;
  readonly videoWidth: number;
  readonly videoHeight: number;
  readonly wanWidth: number;
  readonly wanHeight: number;
}

export const DRAMA_ASPECT_DIMENSIONS: Readonly<Record<DramaAspectRatio, AspectDimensions>> = {
  '9:16': {
    label: '9:16 竖屏短剧（抖音/红果/快手）',
    shortLabel: '9:16 竖屏',
    renderWidth: 768,
    renderHeight: 1344,
    videoWidth: 720,
    videoHeight: 1280,
    wanWidth: 480,
    wanHeight: 832,
  },
  '16:9': {
    label: '16:9 横屏漫剧（B站/YouTube/西瓜）',
    shortLabel: '16:9 横屏',
    renderWidth: 1344,
    renderHeight: 768,
    videoWidth: 1280,
    videoHeight: 720,
    wanWidth: 832,
    wanHeight: 480,
  },
  '3:4': {
    label: '3:4 小红书/图文动态剧',
    shortLabel: '3:4 竖版',
    renderWidth: 896,
    renderHeight: 1152,
    videoWidth: 720,
    videoHeight: 960,
    wanWidth: 576,
    wanHeight: 768,
  },
};

export const DRAMA_CAMERA_MOTION_META: Readonly<Record<DramaCameraMotion, string>> = {
  'zoom-in': '缓慢推进（情绪聚焦）',
  'zoom-out': '拉远全景（揭示格局）',
  'pan-left': '向左平移（场景扫视）',
  'pan-right': '向右横移（角色出场）',
  static: '定格凝视（压迫卡点）',
};

export const DRAMA_TTS_VOICES: ReadonlyArray<{ readonly id: string; readonly label: string }> = [
  { id: 'Tingting', label: '婷婷（普通话女声 · 清晰叙事）' },
  { id: 'Eddy (Chinese (China mainland))', label: 'Eddy（普通话男声 · 沉稳旁白）' },
  { id: 'Reed (Chinese (China mainland))', label: 'Reed（普通话男声 · 热血爽文）' },
  { id: 'Shelley (Chinese (China mainland))', label: 'Shelley（普通话女声 · 柔情解说）' },
  { id: 'Rocko (Chinese (China mainland))', label: 'Rocko（普通话男声 · 悬疑低音）' },
  { id: 'Meijia', label: '美佳（温柔女声 · 都市言情）' },
  { id: 'Sinji', label: '善怡（粤语女声 · 港风短剧）' },
  { id: 'none', label: '静音无配音（仅输出纯画面与字幕）' },
];
