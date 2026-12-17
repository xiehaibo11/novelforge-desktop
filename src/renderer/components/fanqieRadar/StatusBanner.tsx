import type { ReactElement } from 'react';
import type { FanqieBatchResponse, FanqieBook, FanqieFetchResponse, FanqieTrendStat } from '@shared/types';
import { AlertTriangle, Clock, Database, Download, Layers, Loader2, Sparkles, Tag, Wifi, WifiOff, X } from 'lucide-react';
import { formatFetchTime } from './formatters';
import type { MarketInsightSummary, RadarMode, SetState } from './types';
import { BatchDeconstructButtons } from './BatchDeconstructButtons';

export interface StatusBannerProps {
  readonly radarMode: RadarMode;
  readonly trendFilter: string;
  readonly showBatchDiagnostics: boolean;
  readonly batchDeconstructing: boolean;
  readonly exportingFormat: 'json' | 'csv' | 'md' | null;
  readonly showInsights: boolean;
  readonly creatingFromTrend: boolean;
  readonly setTrendFilter: SetState<string>;
  readonly setShowBatchDiagnostics: SetState<boolean>;
  readonly setShowInsights: SetState<boolean>;
  readonly activeCategoryStats: FanqieTrendStat[];
  readonly activeTagStats: FanqieTrendStat[];
  readonly visibleBooks: FanqieBook[];
  readonly marketInsights: MarketInsightSummary | null;
  readonly handleBatchDeconstruct: () => Promise<void>;
  readonly selectedBookIdSet: Set<string>;
  readonly selectedVisibleBooks: FanqieBook[];
  readonly batchProgress: { done: number; total: number } | null;
  readonly setSelectedBookIds: SetState<string[]>;
  readonly handleToggleSelectAllVisible: () => void;
  readonly handleExportBooks: (format: 'json' | 'csv' | 'md') => Promise<void>;
  readonly handleLaunchProjectFromTrend: () => Promise<void>;
  readonly cachedResponse: FanqieFetchResponse | null;
  readonly cachedBatchResponse: FanqieBatchResponse | null;
}

export function StatusBanner({
  radarMode,
  trendFilter,
  showBatchDiagnostics,
  batchDeconstructing,
  exportingFormat,
  showInsights,
  creatingFromTrend,
  setTrendFilter,
  setShowBatchDiagnostics,
  setShowInsights,
  activeCategoryStats,
  activeTagStats,
  visibleBooks,
  marketInsights,
  handleBatchDeconstruct,
  selectedBookIdSet,
  selectedVisibleBooks,
  batchProgress,
  setSelectedBookIds,
  handleToggleSelectAllVisible,
  handleExportBooks,
  handleLaunchProjectFromTrend,
  cachedResponse,
  cachedBatchResponse,
}: StatusBannerProps): ReactElement {
  return (
    <div className="bg-surface/90 border border-border rounded-xl px-4 py-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
          {radarMode === 'batch' && cachedBatchResponse ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                <Layers className="w-3.5 h-3.5" />
                已聚合 {cachedBatchResponse.sourceReports.length} 个公开接口
              </span>
              <span className="font-mono tabular-nums text-slate-300">
                去重后 {cachedBatchResponse.uniqueCount} 本（原始 {cachedBatchResponse.rawTotalCount} 条 · 耗时 {cachedBatchResponse.durationMs}ms）
              </span>
              <button
                type="button"
                onClick={() => setShowBatchDiagnostics((prev) => !prev)}
                className="text-cyber hover:underline text-[11px]"
              >
                {showBatchDiagnostics ? '收起接口状态明细' : '查看接口状态明细'}
              </button>
            </>
          ) : cachedResponse ? (
            <>
              {cachedResponse.source === 'live-api' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                  <Wifi className="w-3.5 h-3.5" />
                  实时接口
                </span>
              )}
              {cachedResponse.source === 'cached' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30 shrink-0">
                  <Database className="w-3.5 h-3.5" />
                  内存缓存
                </span>
              )}
              {cachedResponse.source === 'offline-snapshot' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
                  <WifiOff className="w-3.5 h-3.5" />
                  离线热榜快照
                </span>
              )}
              <span
                className="font-mono text-slate-400 truncate max-w-[460px]"
                title={cachedResponse.apiEndpoint}
              >
                {cachedResponse.apiEndpoint}
              </span>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-400 mr-1">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            {formatFetchTime(
              radarMode === 'batch'
                ? cachedBatchResponse?.fetchedAt ?? ''
                : cachedResponse?.fetchedAt ?? '',
            )}
            <span className="text-slate-200 ml-1">显示 {visibleBooks.length} 本</span>
          </span>

          <BatchDeconstructButtons
            visibleBooks={visibleBooks}
            selectedVisibleBooks={selectedVisibleBooks}
            selectedBookIdSet={selectedBookIdSet}
            batchDeconstructing={batchDeconstructing}
            batchProgress={batchProgress}
            setSelectedBookIds={setSelectedBookIds}
            handleToggleSelectAllVisible={handleToggleSelectAllVisible}
            handleBatchDeconstruct={handleBatchDeconstruct}
          />

          {(['json', 'csv', 'md'] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => void handleExportBooks(fmt)}
              disabled={exportingFormat !== null || visibleBooks.length === 0}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono uppercase bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors disabled:opacity-50"
            >
              {exportingFormat === fmt ? (
                <Loader2 className="w-3 h-3 animate-spin text-cyber" />
              ) : (
                <Download className="w-3 h-3 text-cyber" />
              )}
              {fmt}
            </button>
          ))}
        </div>
      </div>

      {/* Batch Per-Endpoint Diagnostic Chips */}
      {radarMode === 'batch' && cachedBatchResponse && showBatchDiagnostics && (
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-border/60">
          {cachedBatchResponse.sourceReports.map((rep) => {
            const badgeClass =
              rep.status === 'live-api'
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                : rep.status === 'cached'
                  ? 'bg-sky-500/10 text-sky-300 border-sky-500/30'
                  : rep.status === 'offline-snapshot'
                    ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                    : 'bg-rose-500/10 text-rose-300 border-rose-500/30';
            return (
              <span
                key={rep.id}
                title={rep.error || rep.endpoint}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] border font-mono tabular-nums ${badgeClass}`}
              >
                <span className="font-sans">{rep.label}</span>
                <span>{rep.count}本</span>
              </span>
            );
          })}
        </div>
      )}

      {/* Trend Analytics Bar (Clickable Category / Tag Filters) */}
      {(activeCategoryStats.length > 0 || activeTagStats.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60 text-[11px]">
          <span className="inline-flex items-center gap-1 text-slate-400 shrink-0">
            <Tag className="w-3 h-3 text-cyber" />
            热门趋势分布：
          </span>
          {activeCategoryStats.slice(0, 8).map((stat) => {
            const selected = trendFilter === stat.name;
            return (
              <button
                key={`cat-${stat.name}`}
                type="button"
                onClick={() => setTrendFilter(selected ? '' : stat.name)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border transition-colors ${
                  selected
                    ? 'bg-accent text-white border-accent'
                    : 'bg-panel text-slate-300 border-border hover:border-slate-500'
                }`}
              >
                <span>{stat.name}</span>
                <span className="font-mono tabular-nums opacity-75">{stat.count}</span>
              </button>
            );
          })}
          {trendFilter && (
            <button
              type="button"
              onClick={() => setTrendFilter('')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 border border-rose-500/30"
            >
              <X className="w-3 h-3" />
              清除趋势筛选
            </button>
          )}
        </div>
      )}

      {(radarMode === 'batch' ? cachedBatchResponse?.warning : cachedResponse?.warning) && (
        <div className="flex items-start gap-2 pt-2 border-t border-border/60 text-xs text-amber-300/90">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
          <span>
            {radarMode === 'batch' ? cachedBatchResponse?.warning : cachedResponse?.warning}
          </span>
        </div>
      )}

      {/* Market Trend Insights & Title Formula Panel */}
      {marketInsights && (
        <div className="pt-2.5 border-t border-border/60 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowInsights((prev) => !prev)}
                className="inline-flex items-center gap-1.5 font-semibold text-cyber hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {showInsights ? '收起爆款选品洞察' : '展开爆款选品洞察'}
              </button>
              <span className="font-mono tabular-nums text-slate-400">
                均分 <strong className="text-amber-300">{marketInsights.avgScore}</strong> · ≥9.3 高分{' '}
                <strong className="text-emerald-300">{marketInsights.highScoreCount}</strong> 本 · 连载占比{' '}
                <strong className="text-slate-200">{marketInsights.ongoingPct}%</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={() => void handleLaunchProjectFromTrend()}
              disabled={creatingFromTrend}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
            >
              {creatingFromTrend ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              按当前热榜趋势一键建新书
            </button>
          </div>

          {showInsights && marketInsights.topPatterns.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-2">
              {marketInsights.topPatterns.map((pat) => (
                <div
                  key={pat.label}
                  className="p-2.5 rounded-lg bg-panel/75 border border-border/80 space-y-1 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-slate-200 truncate">{pat.label}</span>
                    <span className="font-mono tabular-nums text-accent font-bold shrink-0">
                      {pat.count}本
                    </span>
                  </div>
                  <p className="text-slate-400 truncate" title={pat.sampleTitle}>
                    例：{pat.sampleTitle}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
