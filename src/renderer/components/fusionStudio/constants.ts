import type { FusionWeights } from '@shared/types';

export type BlueprintSubTab = 'overview' | 'chapters' | 'opening';

export type FusionNotify = (message: string, level?: 'success' | 'info' | 'error') => void;

export interface SliderMeta {
  key: keyof FusionWeights;
  label: string;
  desc: string;
  accentClass: string;
}

export const WEIGHT_SLIDERS: ReadonlyArray<SliderMeta> = [
  {
    key: 'worldBuilding',
    label: '世界观与主线纵深',
    desc: '规则体系、势力博弈与大局暗线（前期宜轻防设定墙，中后期宜拉高）',
    accentClass: 'studio-slider studio-slider-cyber',
  },
  {
    key: 'goldenFinger',
    label: '金手指占比',
    desc: '外挂出镜频次与破局主导权（前期宜高立卖点，中后期宜加代价防膨胀）',
    accentClass: 'studio-slider',
  },
  {
    key: 'pacingAndCoolPoints',
    label: '节奏与爽点密度',
    desc: '钩子反转与高能推进（前期重留存，中后期重破局夺利与伏笔回收）',
    accentClass: 'studio-slider',
  },
  {
    key: 'comedyAndMemes',
    label: '风格张力与对话密度',
    desc: '对白交锋、情绪温差与反差质感（后期大场面宜适当收紧留白）',
    accentClass: 'studio-slider studio-slider-cyber',
  },
];

export const QUICK_FREE_STYLES: readonly string[] = [
  '悬疑暗黑',
  '热血燃向',
  '轻松日常',
  '智斗反转',
  '权谋正剧',
  '商战神豪',
  '治愈种田',
  '搞笑',
  '甜宠拉扯',
  '无限流',
  '群像',
];
