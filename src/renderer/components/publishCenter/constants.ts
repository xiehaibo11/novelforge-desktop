import type { ChapterPublishStatus, CreatorPlatformId } from '@shared/types';
import type { BadgeTone } from '../ui/Badge';

export const PLATFORM_ORDER: readonly CreatorPlatformId[] = [
  'fanqie',
  'qidian',
  'qimao',
  'zongheng',
  'faloo',
  'jjwxc',
  'shuqi',
  '17k',
];

export const PUBLISH_STATUS_BADGE: Readonly<
  Record<ChapterPublishStatus, { label: string; tone: BadgeTone }>
> = {
  unpublished: { label: '待发布', tone: 'neutral' },
  scheduled: { label: '已排期', tone: 'cyber' },
  published: { label: '已发布', tone: 'success' },
  failed: { label: '发布异常', tone: 'danger' },
};
