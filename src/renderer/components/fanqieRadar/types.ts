import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { FanqieApiMode, FanqieBook, FanqieChannel, FanqieRankType } from '@shared/types';

export type SetState<T> = Dispatch<SetStateAction<T>>;

export type RadarMode = FanqieApiMode | 'batch';

export type RadarNotify = (
  message: string,
  level?: 'success' | 'info' | 'error',
  action?: { label: string; onClick: () => void }
) => void;

export interface MarketInsightSummary {
  avgScore: number;
  highScoreCount: number;
  ongoingPct: number;
  topPatterns: Array<{ label: string; count: number; sampleTitle: string }>;
}

export interface FanqieSingleFetchOptions {
  readonly mode: FanqieApiMode;
  readonly channel: FanqieChannel;
  readonly rankType: FanqieRankType;
  readonly categoryId: string;
  readonly keyword: string;
  readonly pages: number;
  readonly offset: number;
  readonly forceRefresh: boolean;
  readonly append?: boolean;
}

export type FanqieSingleFetch = (opts: FanqieSingleFetchOptions) => Promise<void>;

export interface RadarViewState {
  readonly isMountedRef: RefObject<boolean>;
  readonly requestSeqRef: RefObject<number>;
  readonly radarMode: RadarMode;
  readonly channel: FanqieChannel;
  readonly rankType: FanqieRankType;
  readonly categoryGender: 'male' | 'female';
  readonly categoryId: string;
  readonly pages: number;
  readonly keyword: string;
  readonly searchQuery: string;
  readonly trendFilter: string;
  readonly useLlmDeconstruct: boolean;
  readonly batchChannels: FanqieChannel[];
  readonly batchRankTypes: FanqieRankType[];
  readonly batchCategoryIds: string[];
  readonly batchPagesPerSource: number;
  readonly showBatchDiagnostics: boolean;
  readonly loading: boolean;
  readonly loadingMore: boolean;
  readonly batchLoading: boolean;
  readonly fetchError: string | null;
  readonly deconstructingIds: string[];
  readonly selectedBookIds: string[];
  readonly batchDeconstructing: boolean;
  readonly batchProgress: { done: number; total: number } | null;
  readonly importingTxt: boolean;
  readonly exportingFormat: 'json' | 'csv' | 'md' | null;
  readonly showInsights: boolean;
  readonly creatingFromTrend: boolean;
  readonly activeDirectoryBook: FanqieBook | null;
  readonly companionSeedBook: FanqieBook | null;
  readonly setRadarMode: SetState<RadarMode>;
  readonly setChannel: SetState<FanqieChannel>;
  readonly setRankType: SetState<FanqieRankType>;
  readonly setCategoryGender: SetState<'male' | 'female'>;
  readonly setCategoryId: SetState<string>;
  readonly setPages: SetState<number>;
  readonly setKeyword: SetState<string>;
  readonly setSearchQuery: SetState<string>;
  readonly setTrendFilter: SetState<string>;
  readonly setUseLlmDeconstruct: SetState<boolean>;
  readonly setBatchChannels: SetState<FanqieChannel[]>;
  readonly setBatchRankTypes: SetState<FanqieRankType[]>;
  readonly setBatchCategoryIds: SetState<string[]>;
  readonly setBatchPagesPerSource: SetState<number>;
  readonly setShowBatchDiagnostics: SetState<boolean>;
  readonly setLoading: SetState<boolean>;
  readonly setLoadingMore: SetState<boolean>;
  readonly setBatchLoading: SetState<boolean>;
  readonly setFetchError: SetState<string | null>;
  readonly setDeconstructingIds: SetState<string[]>;
  readonly setSelectedBookIds: SetState<string[]>;
  readonly setBatchDeconstructing: SetState<boolean>;
  readonly setBatchProgress: SetState<{ done: number; total: number } | null>;
  readonly setImportingTxt: SetState<boolean>;
  readonly setExportingFormat: SetState<'json' | 'csv' | 'md' | null>;
  readonly setShowInsights: SetState<boolean>;
  readonly setCreatingFromTrend: SetState<boolean>;
  readonly setActiveDirectoryBook: SetState<FanqieBook | null>;
  readonly setCompanionSeedBook: SetState<FanqieBook | null>;
}
