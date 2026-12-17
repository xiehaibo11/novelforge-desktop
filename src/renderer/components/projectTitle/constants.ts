import type { TargetPlatform } from '@shared/types';

export const PLATFORM_OPTIONS: ReadonlyArray<{ value: TargetPlatform; label: string }> = [
  { value: 'fanqie', label: '番茄小说' },
  { value: 'qidian', label: '起点中文网' },
  { value: 'feilu', label: '飞卢小说' },
  { value: 'custom', label: '自定义' },
];

export const DEFAULT_KEYWORDS: readonly string[] = [];

export const QUICK_KEYWORD_POOL: readonly string[] = [
  '暴富',
  '规则怪谈',
  '无限流',
  '隐藏职业',
  '商战逆袭',
  '香火成神',
  '反套路',
  '先知',
  '迪化',
  '末世囤货',
];
