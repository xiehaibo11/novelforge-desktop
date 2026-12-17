import type { ChapterPublishStatus, CreatorPlatformId } from '@shared/types';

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
  Record<ChapterPublishStatus, { label: string; cls: string }>
> = {
  unpublished: {
    label: '待发布',
    cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  },
  scheduled: {
    label: '已排期',
    cls: 'bg-cyber/15 text-cyber border-cyber/35',
  },
  published: {
    label: '已发布',
    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  },
  failed: {
    label: '发布异常',
    cls: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  },
};
