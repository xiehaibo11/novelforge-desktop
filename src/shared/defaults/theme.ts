// 主题默认值：主题预设与强调色预设。
import type { AccentColorId, AppThemeId } from '../types';

export interface ThemePresetMeta {
  readonly id: AppThemeId;
  readonly label: string;
  readonly mode: 'light' | 'dark';
  readonly desc: string;
  readonly canvasHex: string;
  readonly surfaceHex: string;
  readonly panelHex: string;
  readonly accentHex: string;
  readonly cyberHex: string;
}

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    id: 'daylight',
    label: '晴空白昼',
    mode: 'light',
    desc: '清爽通透淡蓝灰底 + 纯白卡片（默认推荐）',
    canvasHex: '#f1f5f9',
    surfaceHex: '#ffffff',
    panelHex: '#f8fafc',
    accentHex: '#ea580c',
    cyberHex: '#0284c7',
  },
  {
    id: 'warm-paper',
    label: '暖纸阅读',
    mode: 'light',
    desc: '温润米白羊皮纸质感，长时间码字护眼不累',
    canvasHex: '#f4eee4',
    surfaceHex: '#fffdf8',
    panelHex: '#f8f2e7',
    accentHex: '#d97706',
    cyberHex: '#0f766e',
  },
  {
    id: 'mint-eye',
    label: '护眼豆沙绿',
    mode: 'light',
    desc: '经典网文码字护眼浅绿，柔和舒缓视疲劳',
    canvasHex: '#e7f2eb',
    surfaceHex: '#f6fbf8',
    panelHex: '#edf6f0',
    accentHex: '#059669',
    cyberHex: '#0284c7',
  },
  {
    id: 'sakura-rose',
    label: '樱雾柔粉',
    mode: 'light',
    desc: '轻盈樱粉浅雾 + 薰衣草紫，适合轻松/言情创作',
    canvasHex: '#fdf2f6',
    surfaceHex: '#ffffff',
    panelHex: '#fcf5f8',
    accentHex: '#e11d48',
    cyberHex: '#7c3aed',
  },
  {
    id: 'twilight',
    label: '暮光灰蓝',
    mode: 'dark',
    desc: '柔和中暗蓝灰层次，夜间码字通透不死黑',
    canvasHex: '#1f2636',
    surfaceHex: '#283146',
    panelHex: '#313c56',
    accentHex: '#f97316',
    cyberHex: '#38bdf8',
  },
  {
    id: 'obsidian',
    label: '暗夜曜石',
    mode: 'dark',
    desc: '经典极客深暗色高对比度方案',
    canvasHex: '#0b0e14',
    surfaceHex: '#131823',
    panelHex: '#1a2130',
    accentHex: '#f97316',
    cyberHex: '#38bdf8',
  },
];

export const ACCENT_PRESETS: ReadonlyArray<{
  readonly id: AccentColorId;
  readonly label: string;
  readonly hex: string;
  readonly rgb: string;
}> = [
  { id: 'theme-default', label: '跟随主题', hex: '#ea580c', rgb: '' },
  { id: 'orange', label: '番茄橙', hex: '#ea580c', rgb: '234 88 12' },
  { id: 'sky', label: '晴空蓝', hex: '#0284c7', rgb: '2 132 199' },
  { id: 'emerald', label: '翡翠绿', hex: '#059669', rgb: '5 150 105' },
  { id: 'rose', label: '绯红玫瑰', hex: '#e11d48', rgb: '225 29 72' },
  { id: 'violet', label: '紫罗兰', hex: '#7c3aed', rgb: '124 58 237' },
  { id: 'amber', label: '琥珀金', hex: '#d97706', rgb: '217 119 6' },
];
