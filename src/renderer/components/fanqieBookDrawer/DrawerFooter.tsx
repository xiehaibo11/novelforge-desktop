import { GitMerge, Sparkles, ArrowRight, BookOpen, CheckCircle2 } from 'lucide-react';
import type { ReactElement } from 'react';
import type { FanqieBook, FanqieBookDirectoryResponse } from '@shared/types';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';

export interface DrawerFooterProps {
  book: FanqieBook;
  onRecommendFusion?: (book: FanqieBook) => void;
  handleCloseDrawer: () => void;
  handleOpenBookHomeInApp: () => void;
  isDeconstructed: boolean;
  onJumpToFusion: () => void;
  isDeconstructing: boolean;
  handleDeconstructWithDirectory: () => Promise<void>;
  allChaptersUnlocked: boolean;
  directory: FanqieBookDirectoryResponse | null;
  readerNotes: string;
}

/** 抽屉底部操作区（推荐融书、应用内看主页、拆书入库 / 去融书台） */
export function DrawerFooter({
  book,
  onRecommendFusion,
  handleCloseDrawer,
  handleOpenBookHomeInApp,
  isDeconstructed,
  onJumpToFusion,
  isDeconstructing,
  handleDeconstructWithDirectory,
  allChaptersUnlocked,
  directory,
  readerNotes,
}: DrawerFooterProps): ReactElement {
  return (
    <div className="px-5 py-3.5 border-t border-border bg-surface flex flex-wrap items-center justify-between gap-3 shrink-0">
      <p className="text-[11px] text-slate-400 max-w-[340px] leading-snug">
        {allChaptersUnlocked
          ? `全书 ${directory?.totalChapters ?? 0} 章均已解锁畅读；点任意章可打开应用内阅读器并开启「边读边拆笔记」，支持按全书完整目录结构一键深度拆书。`
          : '扫码/手机号登录态已自动持久保存；已解锁章节可直接在应用内畅读并记录个人拆书笔记，按全书目录结构深度拆书。'}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {onRecommendFusion && (
          <Button
            variant="tinted"
            tone="accent"
            size="md"
            onClick={() => {
              handleCloseDrawer();
              onRecommendFusion(book);
            }}
            className="px-3 py-2 rounded-xl"
          >
            <GitMerge className="w-3.5 h-3.5" />
            推荐相近书融书
          </Button>
        )}
        <Button variant="secondary" size="md" onClick={handleOpenBookHomeInApp} className="px-3 py-2 rounded-xl text-cyber border-cyber/40">
          <BookOpen className="w-3.5 h-3.5" />
          应用内看本书主页
        </Button>

        {isDeconstructed ? (
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={() => void handleDeconstructWithDirectory()}
              disabled={isDeconstructing}
              title="结合全书完整分卷目录与个人笔记重新深化拆书卡"
              className="px-3 py-2 rounded-xl text-accent border-accent/40"
            >
              {isDeconstructing ? <Spinner /> : <Sparkles className="w-3.5 h-3.5" />}
              {isDeconstructing
                ? '正在更新拆书…'
                : readerNotes.trim().length > 0
                  ? '全书目录+笔记更新拆书'
                  : '用全书目录更新拆书'}
            </Button>
            <Button
              variant="tinted"
              tone="success"
              size="md"
              onClick={() => {
                handleCloseDrawer();
                onJumpToFusion();
              }}
              className="px-3.5 py-2 rounded-xl"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              已入库 · 去融书台
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </>
        ) : (
          <Button
            variant="primary"
            size="md"
            onClick={() => void handleDeconstructWithDirectory()}
            disabled={isDeconstructing}
            className="px-3.5 py-2 rounded-xl"
          >
            {isDeconstructing ? <Spinner /> : <Sparkles className="w-3.5 h-3.5" />}
            {isDeconstructing
              ? '正在拆书…'
              : directory && directory.totalChapters > 0
                ? readerNotes.trim().length > 0
                  ? `全书${directory.totalChapters}章目录+笔记拆书`
                  : `全书目录深度拆书（共${directory.totalChapters}章）`
                : '深度拆书入库'}
          </Button>
        )}
      </div>
    </div>
  );
}
