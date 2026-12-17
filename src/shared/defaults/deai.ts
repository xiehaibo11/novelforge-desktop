// 去 AI 味默认值：题材画像选项。
import type { DeAiGenreProfile } from '../types';

export const DEAI_GENRE_PROFILES: ReadonlyArray<{
  readonly value: DeAiGenreProfile;
  readonly label: string;
  readonly hint: string;
}> = [
  { value: 'general', label: '通用网文', hint: '平衡节奏、自然口语与动作画面' },
  { value: 'comedy', label: '搞笑轻喜', hint: '保留原有笑点，只修节奏，不新增梗' },
  { value: 'xuanhuan', label: '玄幻修仙', hint: '去书面八股，保留凌厉出招与气场张力' },
  { value: 'urban', label: '都市爽文', hint: '贴合现代生活口吻与明快打脸节奏' },
  { value: 'suspense', label: '悬疑惊悚', hint: '克制铺垫、强化感官冷意与短句窒息感' },
  { value: 'romance', label: '言情甜虐', hint: '去油腻霸总套话，细腻拉扯与微表情落地' },
];

/** 单章字数底线（本工具单章目标 4000 字，番茄推荐评估也按连续日更 4000 字计）：精修与去 AI 味不能把满 4000 字的章节改到 4000 以下 */
export const CHAPTER_MIN_CHARS = 4000;
