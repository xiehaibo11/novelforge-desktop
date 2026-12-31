import type { ReactElement } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Button } from '../ui/Button';
import { DialogFooter } from '../ui/Dialog';
import { Spinner } from '../ui/Spinner';

export interface LaunchNovelFooterProps {
  readonly launching: boolean;
  readonly checkingTitle: boolean;
  readonly titleCheckError: string | null;
  readonly titleCheckNote: string | null;
  readonly chosenTitle: string;
  readonly confirmingReplace: boolean;
  readonly onClose: () => void;
  readonly handleSubmit: () => Promise<void>;
}

export function LaunchNovelFooter({ launching, checkingTitle, titleCheckError, titleCheckNote, chosenTitle, confirmingReplace, onClose, handleSubmit }: LaunchNovelFooterProps): ReactElement {
  const busy = launching || checkingTitle;
  return (
    <DialogFooter className="justify-between gap-3 pt-3.5">
      {titleCheckError ? (
        <span className="text-[11px] text-danger flex-1 min-w-[240px]">
          {titleCheckError}。可在融书台点「按剧情换短名」，或在上方改一个书名再试。
        </span>
      ) : titleCheckNote ? (
        <span className="text-[11px] text-warning flex-1 min-w-[240px]">
          {titleCheckNote}。再点一次确认立项。
        </span>
      ) : confirmingReplace ? (
        <span className="text-[11px] text-warning">
          将清空本书全部章节、角色、伏笔、账本和短剧，覆盖前已自动备份旧资料。再点一次确认覆盖。
        </span>
      ) : (
        <span className="text-[11px] text-slate-400">
          四幕接力引擎会把一章拆成「开篇压迫 → 矛盾博弈 → 底牌反杀 → 断章钩」逐幕写足字数
        </span>
      )}
      <div className="flex items-center gap-2">
        <Button size="md" onClick={onClose} disabled={busy}>
          先等等
        </Button>
        <Button
          variant="primary"
          size="md"
          onClick={() => void handleSubmit()}
          disabled={busy || !chosenTitle.trim()}
          className="px-4"
        >
          {busy ? <Spinner /> : <Sparkles className="w-3.5 h-3.5" />}
          {checkingTitle ? '全网深度查重中…' : launching ? '正在立项并导入设定…' : confirmingReplace ? '确认覆盖本书并立项' : '确认立项并开始写小说'}
          {!busy && <ArrowRight className="w-3.5 h-3.5" />}
        </Button>
      </div>
    </DialogFooter>
  );
}
