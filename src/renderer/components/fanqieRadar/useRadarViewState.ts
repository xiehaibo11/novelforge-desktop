import { useRef, useState } from 'react';
import type { FanqieBatchResponse, FanqieBook, FanqieChannel, FanqieFetchResponse, FanqieRankType } from '@shared/types';
import type { RadarMode, RadarViewState } from './types';

export function useRadarViewState(
  cachedResponse: FanqieFetchResponse | null,
  cachedBatchResponse: FanqieBatchResponse | null,
): RadarViewState {
  const isMountedRef = useRef<boolean>(true);
  const requestSeqRef = useRef<number>(0);

  const [radarMode, setRadarMode] = useState<RadarMode>(() =>
    cachedBatchResponse && !cachedResponse ? 'batch' : cachedResponse?.mode ?? 'ranking',
  );
  const [channel, setChannel] = useState<FanqieChannel>(
    () => cachedResponse?.books[0]?.channel ?? 'male',
  );
  const [rankType, setRankType] = useState<FanqieRankType>(
    () => cachedResponse?.books[0]?.rankType ?? 'read',
  );
  const [categoryGender, setCategoryGender] = useState<'male' | 'female'>('male');
  const [categoryId, setCategoryId] = useState<string>('257');
  const [pages, setPages] = useState<number>(1);
  const [keyword, setKeyword] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('穿书');
  const [trendFilter, setTrendFilter] = useState<string>('');
  const [useLlmDeconstruct, setUseLlmDeconstruct] = useState<boolean>(false);

  // Batch aggregation configurator state
  const [batchChannels, setBatchChannels] = useState<FanqieChannel[]>(['male', 'female']);
  const [batchRankTypes, setBatchRankTypes] = useState<FanqieRankType[]>([
    'read',
    'new',
    'hot',
    'complete',
  ]);
  const [batchCategoryIds, setBatchCategoryIds] = useState<string[]>([
    '257',
    '262',
    '539',
    '267',
  ]);
  const [batchPagesPerSource, setBatchPagesPerSource] = useState<number>(1);
  const [showBatchDiagnostics, setShowBatchDiagnostics] = useState<boolean>(true);

  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [batchLoading, setBatchLoading] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [deconstructingIds, setDeconstructingIds] = useState<string[]>([]);
  const [selectedBookIds, setSelectedBookIds] = useState<string[]>([]);
  const [batchDeconstructing, setBatchDeconstructing] = useState<boolean>(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const [importingTxt, setImportingTxt] = useState<boolean>(false);
  const [exportingFormat, setExportingFormat] = useState<'json' | 'csv' | 'md' | null>(null);
  const [showInsights, setShowInsights] = useState<boolean>(true);
  const [creatingFromTrend, setCreatingFromTrend] = useState<boolean>(false);
  const [activeDirectoryBook, setActiveDirectoryBook] = useState<FanqieBook | null>(null);
  const [companionSeedBook, setCompanionSeedBook] = useState<FanqieBook | null>(null);

  return {
    isMountedRef,
    requestSeqRef,
    radarMode,
    channel,
    rankType,
    categoryGender,
    categoryId,
    pages,
    keyword,
    searchQuery,
    trendFilter,
    useLlmDeconstruct,
    batchChannels,
    batchRankTypes,
    batchCategoryIds,
    batchPagesPerSource,
    showBatchDiagnostics,
    loading,
    loadingMore,
    batchLoading,
    fetchError,
    deconstructingIds,
    selectedBookIds,
    batchDeconstructing,
    batchProgress,
    importingTxt,
    exportingFormat,
    showInsights,
    creatingFromTrend,
    activeDirectoryBook,
    companionSeedBook,
    setRadarMode,
    setChannel,
    setRankType,
    setCategoryGender,
    setCategoryId,
    setPages,
    setKeyword,
    setSearchQuery,
    setTrendFilter,
    setUseLlmDeconstruct,
    setBatchChannels,
    setBatchRankTypes,
    setBatchCategoryIds,
    setBatchPagesPerSource,
    setShowBatchDiagnostics,
    setLoading,
    setLoadingMore,
    setBatchLoading,
    setFetchError,
    setDeconstructingIds,
    setSelectedBookIds,
    setBatchDeconstructing,
    setBatchProgress,
    setImportingTxt,
    setExportingFormat,
    setShowInsights,
    setCreatingFromTrend,
    setActiveDirectoryBook,
    setCompanionSeedBook,
  };
}
