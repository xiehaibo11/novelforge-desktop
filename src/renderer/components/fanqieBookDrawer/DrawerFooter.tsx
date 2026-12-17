import { GitMerge, Loader2, Sparkles, ArrowRight, BookOpen, CheckCircle2 } from 'lucide-react';
import type { ReactElement } from 'react';
import type { FanqieBook, FanqieBookDirectoryResponse } from '@shared/types';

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
              <button
                type="button"
                onClick={() => {
                  handleCloseDrawer();
                  onRecommendFusion(book);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-accent/15 hover:bg-accent/25 text-accent border border-accent/40 transition-colors"
              >
                <GitMerge className="w-3.5 h-3.5" />
                推荐相近书融书
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenBookHomeInApp}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-panel hover:bg-canvas text-cyber border border-cyber/40 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              应用内看本书主页
            </button>

            {isDeconstructed ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleDeconstructWithDirectory()}
                  disabled={isDeconstructing}
                  title="结合全书完整分卷目录与个人笔记重新深化拆书卡"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-panel hover:bg-canvas text-accent border border-accent/40 transition-colors disabled:opacity-60"
                >
                  {isDeconstructing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {isDeconstructing
                    ? '正在更新拆书…'
                    : readerNotes.trim().length > 0
                      ? '全书目录+笔记更新拆书'
                      : '用全书目录更新拆书'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleCloseDrawer();
                    onJumpToFusion();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  已入库 · 去融书台
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void handleDeconstructWithDirectory()}
                disabled={isDeconstructing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-60"
              >
                {isDeconstructing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {isDeconstructing
                  ? '正在拆书…'
                  : directory && directory.totalChapters > 0
                    ? readerNotes.trim().length > 0
                      ? `全书${directory.totalChapters}章目录+笔记拆书`
                      : `全书目录深度拆书（共${directory.totalChapters}章）`
                    : '深度拆书入库'}
              </button>
            )}
          </div>
        </div>
  );
}
