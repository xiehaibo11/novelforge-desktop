// 一键精修的章节规则：哪些章能修、底稿怎么存、两版怎么换。主进程与渲染层共用（纯函数）。
import type { ChapterItem, ChapterOtherVersion } from './types';

/** 从存档或 IPC 参数里取出底稿；格式不对就当没有 */
export function pickOtherVersion(chapter: Record<string, unknown>): { otherVersion?: ChapterOtherVersion } {
  const raw = chapter.otherVersion;
  if (typeof raw !== 'object' || raw === null) return {};
  const { content, aiScore, polishedAt } = raw as Record<string, unknown>;
  if (typeof content !== 'string' || content.trim().length === 0) return {};
  return {
    otherVersion: {
      content,
      ...(typeof aiScore === 'number' && Number.isFinite(aiScore) ? { aiScore } : {}),
      ...(typeof polishedAt === 'string' ? { polishedAt } : {}),
    },
  };
}

/** 现在的正文就是精修完的那一版，之后没再改过 */
export const isPolishedNow = (chapter: ChapterItem): boolean => chapter.otherVersion?.polishedAt === chapter.updatedAt;

/** 不用精修的原因；null 表示可以修 */
export function polishSkipReason(chapter: ChapterItem): string | null {
  if (chapter.content.trim().length === 0) return '还没有正文';
  if (chapter.publishStatus === 'published') return '已经发布，不改，免得和平台上的不一样';
  if (isPolishedNow(chapter)) return '已经精修过，之后没再改动';
  return null;
}

/** 把正文和底稿对调：精修版换回原文，再点一次换回精修版 */
export function swapVersions(chapter: ChapterItem, now: string): Partial<ChapterItem> {
  const other = chapter.otherVersion;
  if (!other) return {};
  return {
    content: other.content,
    aiScore: other.aiScore,
    otherVersion: {
      content: chapter.content,
      ...(chapter.aiScore === undefined ? {} : { aiScore: chapter.aiScore }),
      ...(other.polishedAt ? {} : { polishedAt: now }),
    },
    updatedAt: now,
  };
}

/** 后台精修（或换版本）改了编辑框里开着的这一章，而作者手上有没保存的正文：不能盖掉作者的 */
export function polishedUnderDraft(prev: ChapterItem | null, next: ChapterItem, draft: string): boolean {
  return (
    prev?.id === next.id &&
    draft !== prev.content &&
    draft !== next.content &&
    prev.content !== next.content &&
    prev.otherVersion?.polishedAt !== next.otherVersion?.polishedAt
  );
}
