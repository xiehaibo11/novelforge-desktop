import type { ReactElement } from 'react';
import type { ChapterItem } from '@shared/types';
import { Button } from '../ui/Button';

interface Props {
  readonly chapter: ChapterItem;
  readonly blocked: boolean;
  readonly onConfirm: () => Promise<void>;
}

/** 手工改完先保存，再由作者确认；修改状态或拿到低 AI 分不消除提示。 */
export function DraftReviewNotice({ chapter, blocked, onConfirm }: Props): ReactElement | null {
  if (!chapter.incompleteReason && !chapter.reviewReason) return null;
  return (
    <div role="status" className="shrink-0 rounded-xl border border-warning/40 bg-warning/10 p-2.5 text-xs text-warning">
      <div className="flex items-center justify-between gap-2">
        <strong>暂停连写和发布 · {chapter.incompleteReason ? '本章尚未写完' : '本章需要复核'}</strong>
        <Button size="xs" variant="secondary" disabled={blocked || !chapter.content.trim()} onClick={() => void onConfirm()}>
          我已读完并确认本章完整
        </Button>
      </div>
      <p>{[chapter.incompleteReason, chapter.reviewReason].filter(Boolean).join('。')}</p>
      {blocked && <p>请在编辑完成后保存本章，再确认。</p>}
    </div>
  );
}
