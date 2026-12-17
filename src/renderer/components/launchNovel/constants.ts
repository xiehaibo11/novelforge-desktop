export interface LaunchTargetWordPreset {
  readonly value: number;
  readonly label: string;
  readonly hint: string;
}

export const TARGET_WORD_PRESETS: ReadonlyArray<LaunchTargetWordPreset> = [
  { value: 2000, label: '2000 字', hint: '轻快短章' },
  { value: 3000, label: '3000 字', hint: '三幕标准' },
  { value: 4000, label: '4000 字 · 推荐', hint: '四幕标准大章' },
  { value: 5000, label: '5000 字', hint: '超长肥章' },
];
