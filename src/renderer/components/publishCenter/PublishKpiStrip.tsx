import type { ReactElement } from 'react';
import type { ChapterItem, PublishApiConfig } from '@shared/types';
import type { PublishStats } from './types';

export interface PublishKpiStripProps {
  readonly stats: PublishStats;
  readonly chapters: ChapterItem[];
  readonly pubConfig: PublishApiConfig;
}

export function PublishKpiStrip({ stats, chapters, pubConfig }: PublishKpiStripProps): ReactElement {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="p-3.5 rounded-2xl bg-surface border border-border">
        <div className="text-[11px] text-slate-400">全书存稿总字数</div>
        <div className="text-lg font-bold font-mono tabular-nums text-slate-100 mt-1">
          {stats.totalWords.toLocaleString()} <span className="text-xs font-normal text-slate-400">字</span>
        </div>
      </div>
      <div className="p-3.5 rounded-2xl bg-surface border border-border">
        <div className="text-[11px] text-slate-400">
          达标可发章节（≥{pubConfig.minWordCountGate}字）
        </div>
        <div className="text-lg font-bold font-mono tabular-nums text-cyber mt-1">
          {stats.readyCount} / {chapters.length} <span className="text-xs font-normal text-slate-400">章</span>
        </div>
      </div>
      <div className="p-3.5 rounded-2xl bg-surface border border-border">
        <div className="text-[11px] text-slate-400">已排期连载章节</div>
        <div className="text-lg font-bold font-mono tabular-nums text-accent mt-1">
          {stats.scheduledCount} <span className="text-xs font-normal text-slate-400">章</span>
        </div>
      </div>
      <div className="p-3.5 rounded-2xl bg-surface border border-border">
        <div className="text-[11px] text-slate-400">累计已发布章节</div>
        <div className="text-lg font-bold font-mono tabular-nums text-emerald-400 mt-1">
          {stats.publishedCount} <span className="text-xs font-normal text-slate-400">章</span>
        </div>
      </div>
    </div>
  );
}
