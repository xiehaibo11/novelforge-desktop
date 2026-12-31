import type { ReactElement } from 'react';
import type { FanqieBatchResponse, FanqieBook, FanqieFetchResponse, FanqieTrendStat } from '@shared/types';
import { AlertTriangle, Clock, Database, Download, Layers, Tag, Wifi, WifiOff, X } from 'lucide-react';
import { Badge, type BadgeTone } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { ToggleChip } from '../ui/ToggleChip';
import { BatchDeconstructButtons } from './BatchDeconstructButtons';
import { MarketInsightsPanel } from './MarketInsightsPanel';
import { formatFetchTime } from './formatters';
import type { MarketInsightSummary, RadarMode, SetState } from './types';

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

/** 数据来源徽章：实时接口、内存缓存、离线快照 */
const SOURCE_BADGE: Record<FanqieFetchResponse['source'], { readonly tone: BadgeTone; readonly label: string }> = {
  'live-api': { tone: 'success', label: '实时接口' },
  cached: { tone: 'cyber', label: '内存缓存' },
  'offline-snapshot': { tone: 'warning', label: '离线热榜快照' },
};

const SOURCE_ICON = {
  'live-api': Wifi,
  cached: Database,
  'offline-snapshot': WifiOff,
} as const;

/** 单接口状态的颜色；失败或其他状态为危险色 */
function reportTone(status: string): BadgeTone {
  if (status === 'live-api') return 'success';
  if (status === 'cached') return 'cyber';
  if (status === 'offline-snapshot') return 'warning';
  return 'danger';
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
  const SourceIcon = cachedResponse ? SOURCE_ICON[cachedResponse.source] : null;
  const sourceBadge = cachedResponse ? SOURCE_BADGE[cachedResponse.source] : null;
  return (
    <div className="bg-surface/90 border border-border rounded-xl px-4 py-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
          {radarMode === 'batch' && cachedBatchResponse ? (
            <>
              <Badge tone="success" size="md" pill className="px-2.5 py-1 font-medium">
                <Layers className="w-3.5 h-3.5" />
                已聚合 {cachedBatchResponse.sourceReports.length} 个公开接口
              </Badge>
              <span className="font-mono tabular-nums text-slate-300">
                去重后 {cachedBatchResponse.uniqueCount} 本（原始 {cachedBatchResponse.rawTotalCount} 条 · 耗时 {cachedBatchResponse.durationMs}ms）
              </span>
              <Button variant="link" size="xs" className="text-cyber hover:underline text-[11px]" onClick={() => setShowBatchDiagnostics((prev) => !prev)}>
                {showBatchDiagnostics ? '收起接口状态明细' : '查看接口状态明细'}
              </Button>
            </>
          ) : cachedResponse && SourceIcon && sourceBadge ? (
            <>
              <Badge tone={sourceBadge.tone} size="md" pill className="px-2.5 py-1 font-medium">
                <SourceIcon className="w-3.5 h-3.5" />
                {sourceBadge.label}
              </Badge>
              <span className="font-mono text-slate-400 truncate max-w-[460px]" title={cachedResponse.apiEndpoint}>
                {cachedResponse.apiEndpoint}
              </span>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-400 mr-1">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            {formatFetchTime(radarMode === 'batch' ? cachedBatchResponse?.fetchedAt ?? '' : cachedResponse?.fetchedAt ?? '')}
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
            <Button
              key={fmt}
              variant="secondary"
              size="xs"
              onClick={() => void handleExportBooks(fmt)}
              disabled={exportingFormat !== null || visibleBooks.length === 0}
              className="font-mono uppercase"
            >
              {exportingFormat === fmt ? <Spinner className="w-3 h-3 text-cyber" /> : <Download className="w-3 h-3 text-cyber" />}
              {fmt}
            </Button>
          ))}
        </div>
      </div>

      {/* Batch Per-Endpoint Diagnostic Chips */}
      {radarMode === 'batch' && cachedBatchResponse && showBatchDiagnostics && (
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-border/60">
          {cachedBatchResponse.sourceReports.map((rep) => (
            <Badge key={rep.id} tone={reportTone(rep.status)} size="sm" title={rep.error || rep.endpoint} className="font-mono tabular-nums">
              <span className="font-sans">{rep.label}</span>
              <span>{rep.count}本</span>
            </Badge>
          ))}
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
              <ToggleChip
                key={`cat-${stat.name}`}
                size="sm"
                tone="accent"
                selected={selected}
                onClick={() => setTrendFilter(selected ? '' : stat.name)}
              >
                <span>{stat.name}</span>
                <span className="font-mono tabular-nums opacity-75">{stat.count}</span>
              </ToggleChip>
            );
          })}
          {trendFilter && (
            <Button variant="danger" size="xs" onClick={() => setTrendFilter('')}>
              <X className="w-3 h-3" />
              清除趋势筛选
            </Button>
          )}
        </div>
      )}

      {(radarMode === 'batch' ? cachedBatchResponse?.warning : cachedResponse?.warning) && (
        <div className="flex items-start gap-2 pt-2 border-t border-border/60 text-xs text-warning">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{radarMode === 'batch' ? cachedBatchResponse?.warning : cachedResponse?.warning}</span>
        </div>
      )}

      {/* Market Trend Insights & Title Formula Panel */}
      {marketInsights && (
        <MarketInsightsPanel
          marketInsights={marketInsights}
          showInsights={showInsights}
          setShowInsights={setShowInsights}
          creatingFromTrend={creatingFromTrend}
          handleLaunchProjectFromTrend={handleLaunchProjectFromTrend}
        />
      )}
    </div>
  );
}
