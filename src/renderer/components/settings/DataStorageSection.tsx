import type { ReactElement } from 'react';
import { Check, Copy, Database, FolderOpen } from 'lucide-react';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';

export interface DataStorageSectionProps {
  readonly dataDir: string;
  readonly copiedPath: boolean;
  readonly openingDir: boolean;
  readonly handleCopyDataDir: () => Promise<void>;
  readonly handleOpenDataDir: () => Promise<void>;
}

export function DataStorageSection({
  dataDir,
  copiedPath,
  openingDir,
  handleCopyDataDir,
  handleOpenDataDir,
}: DataStorageSectionProps): ReactElement {
  return (
    <section className="bg-surface border border-border rounded-2xl p-5 space-y-4">
      <div className="flex items-center gap-2.5 pb-3 border-b border-border/80">
        <div className="w-9 h-9 rounded-xl bg-success/15 border border-success/30 flex items-center justify-center shrink-0">
          <Database className="w-4 h-4 text-success" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-slate-100">本地数据存储</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            项目设定、拆书资产库、融书蓝图历史与配置均采用原子写入落盘在本机目录。
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-panel border border-border">
        <div className="min-w-0 flex-1">
          <span className="block text-[11px] text-slate-400 mb-1">工作区存储目录</span>
          <code className="block text-xs font-mono text-slate-200 break-all">{dataDir}</code>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button onClick={() => void handleCopyDataDir()} className="py-2 bg-surface text-slate-300">
            {copiedPath ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
            复制路径
          </Button>
          <Button variant="tinted" size="md" onClick={() => void handleOpenDataDir()} disabled={openingDir} className="rounded-lg">
            {openingDir ? <Spinner /> : <FolderOpen className="w-3.5 h-3.5" />}
            在访达中打开数据目录
          </Button>
        </div>
      </div>
    </section>
  );
}
