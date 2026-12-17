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
    label: '世界观权重',
    desc: '规则体系、底层设定与跨界冲突',
    accentClass: 'studio-slider studio-slider-cyber',
  },
  {
    key: 'goldenFinger',
    label: '金手指权重',
    desc: '硬核外挂机制、升级闭环与降维打击',
    accentClass: 'studio-slider',
  },
  {
    key: 'pacingAndCoolPoints',
    label: '节奏爽点权重',
    desc: '黄金三章勾子、打脸节奏与情绪拉扯',
    accentClass: 'studio-slider',
  },
  {
    key: 'comedyAndMemes',
    label: '风格张力与对话权重',
    desc: '情绪拉扯、对话节奏、反差感或独特文风密度',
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
