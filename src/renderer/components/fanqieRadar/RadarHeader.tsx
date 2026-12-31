import type { ReactElement } from 'react';
import type { DeconstructedBook } from '@shared/types';
import { ArrowRight, FileUp } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';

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
          <Badge tone="accent" size="sm" pill className="px-2 py-0.5 font-mono tabular-nums">
            拆书库 {deconstructedBooks.length} 本
          </Badge>
        </div>
        <p className="text-sm text-slate-400 mt-1">
          聚合公开榜单（3 频道 × 6 榜）、31 大题材分类子榜与公开搜书接口，合规限频分页抓取、跨榜去重统计与一键导出。
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {deconstructedBooks.length > 0 && (
          <Button variant="tinted" tone="cyber" size="md" onClick={onJumpToFusion}>
            前往拆书与融书台
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        )}
        <Button
          variant="secondary"
          size="md"
          onClick={() => void handleImportTxtDeconstruct()}
          disabled={importingTxt}
        >
          {importingTxt ? <Spinner className="text-cyber" /> : <FileUp className="w-3.5 h-3.5 text-cyber" />}
          导入本地 TXT 拆书
        </Button>
      </div>
    </div>
  );
}
