import { useMemo } from 'react';
import type { ReactElement } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { CreateProjectRequest, DeconstructedBook, FanqieBatchResponse, FanqieFetchResponse } from '@shared/types';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useBatchAggregation } from './fanqieRadar/useBatchAggregation';
import { useBatchDeconstruct } from './fanqieRadar/useBatchDeconstruct';
import { useBookDeconstruct } from './fanqieRadar/useBookDeconstruct';
import { useBookExport } from './fanqieRadar/useBookExport';
import { useFanqieFetch } from './fanqieRadar/useFanqieFetch';
import { useRadarDerived } from './fanqieRadar/useRadarDerived';
import { useRadarModeActions } from './fanqieRadar/useRadarModeActions';
import { useRadarViewState } from './fanqieRadar/useRadarViewState';
import { useTrendProjectLaunch } from './fanqieRadar/useTrendProjectLaunch';
import { FanqieBookDrawer } from './FanqieBookDrawer';
import { FusionCompanionModal } from './FusionCompanionModal';
import { RadarHeader } from './fanqieRadar/RadarHeader';
import { RadarModeSwitcher } from './fanqieRadar/RadarModeSwitcher';
import { RankingControls } from './fanqieRadar/RankingControls';
import { CategoryControls } from './fanqieRadar/CategoryControls';
import { SearchControls } from './fanqieRadar/SearchControls';
import { BatchControls } from './fanqieRadar/BatchControls';
import { StatusBanner } from './fanqieRadar/StatusBanner';
import { ResultsArea } from './fanqieRadar/ResultsArea';

export interface FanqieRadarViewProps {
  api: DesktopApi;
  deconstructedBooks: DeconstructedBook[];
  hasLlmConfigured: boolean;
  cachedResponse: FanqieFetchResponse | null;
  cachedBatchResponse: FanqieBatchResponse | null;
  onResponseChange: (response: FanqieFetchResponse) => void;
  onBatchResponseChange: (response: FanqieBatchResponse) => void;
  onBookDeconstructed: (book: DeconstructedBook) => void;
  onCreateProjectFromTrend: (req: CreateProjectRequest) => Promise<void>;
  onJumpToFusion: () => void;
  onJumpToFusionWithBooks: (deconstructedIds: string[]) => void;
  onNotify: (
    message: string,
    level?: 'success' | 'info' | 'error',
    action?: { label: string; onClick: () => void }
  ) => void;
}

export function FanqieRadarView({
  api,
  deconstructedBooks,
  hasLlmConfigured,
  cachedResponse,
  cachedBatchResponse,
  onResponseChange,
  onBatchResponseChange,
  onBookDeconstructed,
  onCreateProjectFromTrend,
  onJumpToFusion,
  onJumpToFusionWithBooks,
  onNotify,
}: FanqieRadarViewProps): ReactElement {
  const state = useRadarViewState(cachedResponse, cachedBatchResponse);
  const { radarMode, channel, rankType, categoryGender, categoryId, pages, keyword, searchQuery, trendFilter, useLlmDeconstruct, batchChannels, batchRankTypes, batchCategoryIds, batchPagesPerSource, showBatchDiagnostics, loading, loadingMore, batchLoading, fetchError, deconstructingIds, batchDeconstructing, batchProgress, importingTxt, exportingFormat, showInsights, creatingFromTrend, activeDirectoryBook, companionSeedBook, setCategoryGender, setPages, setKeyword, setSearchQuery, setTrendFilter, setUseLlmDeconstruct, setBatchCategoryIds, setBatchPagesPerSource, setShowBatchDiagnostics, setShowInsights, setActiveDirectoryBook, setCompanionSeedBook, setSelectedBookIds } = state;
  // 稳定 seedBook 引用，避免父组件重渲染时推荐弹窗重新请求
  const companionSeed = useMemo(
    () =>
      companionSeedBook
        ? {
            bookId: companionSeedBook.bookId,
            title: companionSeedBook.title,
            author: companionSeedBook.author,
            category: companionSeedBook.category,
            tags: companionSeedBook.tags,
            abstract: companionSeedBook.abstract,
            channel: companionSeedBook.channel,
          }
        : null,
    [companionSeedBook],
  );
  const fetchSingleMode = useFanqieFetch({ state, api, cachedResponse, cachedBatchResponse, onNotify, onResponseChange });
  const { handleModeSwitch, handleChannelChange, handleRankTypeChange, handleSelectCategory, handleSearchSubmit, handleSingleRefresh, handleLoadNextPage } = useRadarModeActions({ state, cachedResponse, onNotify, fetchSingleMode });
  const { toggleBatchChannel, toggleBatchRank, toggleBatchCategory, applyBatchPreset, plannedBatchApiCount, handleRunBatchFetch, handleSearchKeyDown } = useBatchAggregation({ state, api, onNotify, onBatchResponseChange, handleSearchSubmit, handleSingleRefresh });
  const { handleDeconstructBook, handleImportTxtDeconstruct } = useBookDeconstruct({ state, api, onBookDeconstructed, onNotify, onJumpToFusion, onJumpToFusionWithBooks });
  const { deconstructedIdSet, rawBooks, activeCategoryStats, activeTagStats, visibleBooks, busy, visibleCategoriesForTab, marketInsights } = useRadarDerived({ state, deconstructedBooks, cachedResponse, cachedBatchResponse });
  const { handleBatchDeconstruct, selectedBookIdSet, selectedVisibleBooks, handleToggleSelectBook, handleToggleSelectAllVisible } = useBatchDeconstruct({ state, api, onBookDeconstructed, onNotify, onJumpToFusion, onJumpToFusionWithBooks, visibleBooks, deconstructedIdSet });
  const { handleExportBooks } = useBookExport({ state, api, cachedBatchResponse, onNotify, visibleBooks, activeCategoryStats, activeTagStats });
  const { handleLaunchProjectFromTrend } = useTrendProjectLaunch({ state, onCreateProjectFromTrend, visibleBooks, activeCategoryStats, activeTagStats, marketInsights });
  return (
    <div className="p-6 max-w-[1480px] mx-auto space-y-5">
      {/* Header */}
      <RadarHeader
        importingTxt={importingTxt}
        handleImportTxtDeconstruct={handleImportTxtDeconstruct}
        deconstructedBooks={deconstructedBooks}
        onJumpToFusion={onJumpToFusion}
      />
      {/* 4 API Mode Switcher */}
      <RadarModeSwitcher
        radarMode={radarMode}
        useLlmDeconstruct={useLlmDeconstruct}
        setUseLlmDeconstruct={setUseLlmDeconstruct}
        handleModeSwitch={handleModeSwitch}
        hasLlmConfigured={hasLlmConfigured}
      />
      {/* Mode-Specific Control Panel */}
      {radarMode === 'ranking' && (
        <RankingControls
          channel={channel}
          rankType={rankType}
          pages={pages}
          keyword={keyword}
          loading={loading}
          setPages={setPages}
          setKeyword={setKeyword}
          handleChannelChange={handleChannelChange}
          handleRankTypeChange={handleRankTypeChange}
          handleSingleRefresh={handleSingleRefresh}
          handleSearchKeyDown={handleSearchKeyDown}
          busy={busy}
        />
      )}
      {radarMode === 'category' && (
        <CategoryControls
          categoryGender={categoryGender}
          categoryId={categoryId}
          pages={pages}
          loading={loading}
          setCategoryGender={setCategoryGender}
          setPages={setPages}
          handleSelectCategory={handleSelectCategory}
          handleSingleRefresh={handleSingleRefresh}
          busy={busy}
          visibleCategoriesForTab={visibleCategoriesForTab}
        />
      )}
      {radarMode === 'search' && (
        <SearchControls
          searchQuery={searchQuery}
          loading={loading}
          setSearchQuery={setSearchQuery}
          handleSearchSubmit={handleSearchSubmit}
          handleSearchKeyDown={handleSearchKeyDown}
          busy={busy}
        />
      )}
      {radarMode === 'batch' && (
        <BatchControls
          keyword={keyword}
          batchChannels={batchChannels}
          batchRankTypes={batchRankTypes}
          batchCategoryIds={batchCategoryIds}
          batchPagesPerSource={batchPagesPerSource}
          batchLoading={batchLoading}
          setKeyword={setKeyword}
          setBatchCategoryIds={setBatchCategoryIds}
          setBatchPagesPerSource={setBatchPagesPerSource}
          toggleBatchChannel={toggleBatchChannel}
          toggleBatchRank={toggleBatchRank}
          toggleBatchCategory={toggleBatchCategory}
          applyBatchPreset={applyBatchPreset}
          plannedBatchApiCount={plannedBatchApiCount}
          handleRunBatchFetch={handleRunBatchFetch}
        />
      )}

      {/* Status Banner + Batch Export + Batch Deconstruct Bar */}
      {(radarMode === 'batch' ? cachedBatchResponse : cachedResponse) && (
        <StatusBanner
          radarMode={radarMode}
          trendFilter={trendFilter}
          showBatchDiagnostics={showBatchDiagnostics}
          batchDeconstructing={batchDeconstructing}
          exportingFormat={exportingFormat}
          showInsights={showInsights}
          creatingFromTrend={creatingFromTrend}
          setTrendFilter={setTrendFilter}
          setShowBatchDiagnostics={setShowBatchDiagnostics}
          setShowInsights={setShowInsights}
          activeCategoryStats={activeCategoryStats}
          activeTagStats={activeTagStats}
          visibleBooks={visibleBooks}
          marketInsights={marketInsights}
          handleBatchDeconstruct={handleBatchDeconstruct}
          selectedBookIdSet={selectedBookIdSet}
          selectedVisibleBooks={selectedVisibleBooks}
          batchProgress={batchProgress}
          setSelectedBookIds={setSelectedBookIds}
          handleToggleSelectAllVisible={handleToggleSelectAllVisible}
          handleExportBooks={handleExportBooks}
          handleLaunchProjectFromTrend={handleLaunchProjectFromTrend}
          cachedResponse={cachedResponse}
          cachedBatchResponse={cachedBatchResponse}
        />
      )}

      {/* Error State */}
      {fetchError && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{fetchError}</span>
          </div>
          <button
            type="button"
            onClick={() =>
              radarMode === 'batch' ? void handleRunBatchFetch(true) : handleSingleRefresh()
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/20 hover:bg-rose-500/30 text-rose-100"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            重试抓取
          </button>
        </div>
      )}

      {/* Content Area */}
      <ResultsArea
        radarMode={radarMode}
        loadingMore={loadingMore}
        deconstructingIds={deconstructingIds}
        setKeyword={setKeyword}
        setTrendFilter={setTrendFilter}
        setActiveDirectoryBook={setActiveDirectoryBook}
        setCompanionSeedBook={setCompanionSeedBook}
        handleSingleRefresh={handleSingleRefresh}
        handleLoadNextPage={handleLoadNextPage}
        plannedBatchApiCount={plannedBatchApiCount}
        handleRunBatchFetch={handleRunBatchFetch}
        handleDeconstructBook={handleDeconstructBook}
        deconstructedIdSet={deconstructedIdSet}
        visibleBooks={visibleBooks}
        busy={busy}
        cachedResponse={cachedResponse}
        cachedBatchResponse={cachedBatchResponse}
        onJumpToFusion={onJumpToFusion}
        selectedBookIdSet={selectedBookIdSet}
        handleToggleSelectBook={handleToggleSelectBook}
      />

      {/* Book Detail & Public Chapter Directory Drawer */}
      {activeDirectoryBook && (
        <FanqieBookDrawer
          api={api}
          book={activeDirectoryBook}
          isDeconstructed={deconstructedIdSet.has(activeDirectoryBook.bookId)}
          isDeconstructing={deconstructingIds.includes(activeDirectoryBook.bookId)}
          onClose={() => setActiveDirectoryBook(null)}
          onDeconstructBook={handleDeconstructBook}
          onRecommendFusion={(targetBook) => setCompanionSeedBook(targetBook)}
          onJumpToFusion={onJumpToFusion}
          onNotify={onNotify}
        />
      )}

      {/* Smart Similar Book Recommender Modal for Fusion */}
      {companionSeed && (
        <FusionCompanionModal
          api={api}
          seedBook={companionSeed}
          candidatePool={rawBooks}
          deconstructedBooks={deconstructedBooks}
          useLlmDeconstruct={useLlmDeconstruct}
          confirmLabel="一键拆书并去融书台"
          onBookDeconstructed={onBookDeconstructed}
          onConfirmFusionSelection={onJumpToFusionWithBooks}
          onClose={() => setCompanionSeedBook(null)}
          onNotify={(msg, lvl) => onNotify(msg, lvl)}
        />
      )}
    </div>
  );
}
