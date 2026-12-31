import type { ChapterReviewCategory, ChapterStatus, CharacterRole, ContinuationDirection } from '@shared/types';

export const REVIEW_CATEGORY_LABEL: Readonly<Record<ChapterReviewCategory, string>> = {
  drift: '跑偏/标题不符',
  canon: '吃设定/规则冲突',
  detail: '细节不足/概括偷懒',
  character: '人设/人名异常',
  pacing: '节奏/字数失衡',
};

export type BibleTab = 'characters' | 'foreshadows' | 'ledger' | 'skills';

export const DEFAULT_CHAPTER_TARGET_WORDS = 4000;
export const CHAPTER_TARGET_OPTIONS: readonly number[] = [2000, 3000, 4000, 5000];

export const STATUS_META: Readonly<Record<ChapterStatus, { label: string; tone: 'neutral' | 'warning' | 'success' }>> = {
  outline: { label: '细纲', tone: 'neutral' },
  draft: { label: '草稿', tone: 'warning' },
  polished: { label: '已精修', tone: 'success' },
};

/** 实底的青色、红色按钮，配 Button variant="primary" 用：暗色主题下这两种颜色偏亮，字改成深色才看得清 */
export const SOLID_CYBER = 'bg-cyber dark:text-canvas';
export const SOLID_DANGER = 'bg-danger dark:text-canvas';

export const ROLE_LABELS: Readonly<Record<CharacterRole, string>> = {
  protagonist: '主角',
  antagonist: '反派',
  ally: '队友/女主',
  mentor: '师尊/大佬',
  other: '重要配角',
};

export const CONTINUE_DIRECTIONS: ReadonlyArray<{
  readonly value: ContinuationDirection;
  readonly label: string;
}> = [
  { value: 'fusion-auto', label: 'AI 融书自动推进' },
  { value: 'conflict', label: '冲突升级' },
  { value: 'twist', label: '剧情反转' },
  { value: 'cliffhanger', label: '章末悬念' },
  { value: 'comedy', label: '对话张力' },
];
