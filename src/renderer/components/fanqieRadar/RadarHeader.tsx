import type { ReactElement } from 'react';
import type { DeconstructedBook } from '@shared/types';
import { ArrowRight, FileUp, Loader2 } from 'lucide-react';

export interface RadarHeaderProps {
  readonly importingTxt: boolean;
  readonly handleImportTxtDeconstruct: () => Promise<void>;
  readonly deconstructedBooks: DeconstructedBook[];
  readonly onJumpToFusion: () => void;
}

export function RadarHeader({
  importingTxt,
  handleImportTxtDeconstruct,
  deconstructedBooks,
  onJumpToFusion,
}: RadarHeaderProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">
            番茄小说热门 · 全公开 API 聚合雷达
          </h1>
          <span className="px-2 py-0.5 rounded-full text-xs font-mono tabular-nums bg-accent/15 text-accent border border-accent/30">
            拆书库 {deconstructedBooks.length} 本
          </span>
        </div>
        <p className="text-sm text-slate-400 mt-1">
          聚合公开榜单（3 频道 × 6 榜）、31 大题材分类子榜与公开搜书接口，合规限频分页抓取、跨榜去重统计与一键导出。
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {deconstructedBooks.length > 0 && (
          <button
            type="button"
            onClick={onJumpToFusion}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-cyber/10 hover:bg-cyber/20 text-cyber border border-cyber/30 transition-colors"
          >
            前往拆书与融书台
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => void handleImportTxtDeconstruct()}
          disabled={importingTxt}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-panel hover:bg-panel/80 text-slate-200 border border-border transition-colors disabled:opacity-50"
        >
          {importingTxt ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-cyber" />
          ) : (
            <FileUp className="w-3.5 h-3.5 text-cyber" />
          )}
          导入本地 TXT 拆书
        </button>
      </div>
    </div>
  );
}
