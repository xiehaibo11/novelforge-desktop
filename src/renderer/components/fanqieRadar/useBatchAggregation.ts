import type { KeyboardEvent } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { FanqieBatchResponse, FanqieChannel, FanqieRankType } from '@shared/types';
import { HOT_PRESET_CATEGORY_IDS } from './constants';
import type { RadarNotify, RadarViewState } from './types';
import { isEnterKey } from '@renderer/components/ui/keyboard';

export interface BatchAggregation {
  readonly toggleBatchChannel: (target: FanqieChannel) => void;
  readonly toggleBatchRank: (target: FanqieRankType) => void;
  readonly toggleBatchCategory: (targetId: string) => void;
  readonly applyBatchPreset: (preset: 'male-all' | 'female-all' | 'core-all' | 'hot-mega' | 'clear') => void;
  readonly plannedBatchApiCount: number;
  readonly handleRunBatchFetch: (forceRefresh: boolean) => Promise<void>;
  readonly handleSearchKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

interface UseUseBatchAggregationParams {
  readonly state: RadarViewState;
  readonly api: DesktopApi;
  readonly onNotify: RadarNotify;
  readonly onBatchResponseChange: (response: FanqieBatchResponse) => void;
  readonly handleSearchSubmit: (targetQuery?: string) => void;
  readonly handleSingleRefresh: () => void;
}

export function useBatchAggregation({ state, api, onNotify, onBatchResponseChange, handleSearchSubmit, handleSingleRefresh }: UseUseBatchAggregationParams): BatchAggregation {
  const { isMountedRef, radarMode, batchChannels, batchRankTypes, batchCategoryIds, batchPagesPerSource, setTrendFilter, setBatchChannels, setBatchRankTypes, setBatchCategoryIds, setBatchLoading, setFetchError } = state;
  function toggleBatchChannel(target: FanqieChannel): void {
    setBatchChannels((prev) =>
      prev.includes(target) ? prev.filter((item) => item !== target) : [...prev, target],
    );
  }

  function toggleBatchRank(target: FanqieRankType): void {
    setBatchRankTypes((prev) =>
      prev.includes(target) ? prev.filter((item) => item !== target) : [...prev, target],
    );
  }

  function toggleBatchCategory(targetId: string): void {
    setBatchCategoryIds((prev) =>
      prev.includes(targetId) ? prev.filter((item) => item !== targetId) : [...prev, targetId],
    );
  }

  function applyBatchPreset(preset: 'male-all' | 'female-all' | 'core-all' | 'hot-mega' | 'clear'): void {
    if (preset === 'clear') {
      setBatchChannels([]);
      setBatchRankTypes([]);
      setBatchCategoryIds([]);
      return;
    }
    if (preset === 'male-all') {
      setBatchChannels(['male']);
      setBatchRankTypes(['read', 'new', 'hot', 'complete', 'rising', 'curated']);
      setBatchCategoryIds(['257', '262', '1014', '539', '272', '8']);
      return;
    }
    if (preset === 'female-all') {
      setBatchChannels(['female']);
      setBatchRankTypes(['read', 'new', 'hot', 'complete', 'rising', 'curated']);
      setBatchCategoryIds(['267', '253', '246', '748', '24', '79']);
      return;
    }
    if (preset === 'core-all') {
      setBatchChannels(['male', 'female', 'featured']);
      setBatchRankTypes(['read', 'new', 'hot', 'complete']);
      setBatchCategoryIds([]);
      return;
    }
    setBatchChannels(['male', 'female', 'featured']);
    setBatchRankTypes(['read', 'new', 'hot', 'complete', 'rising', 'curated']);
    setBatchCategoryIds([...HOT_PRESET_CATEGORY_IDS]);
  }

  const plannedBatchApiCount =
    batchChannels.length * batchRankTypes.length + batchCategoryIds.length;

  async function handleRunBatchFetch(forceRefresh: boolean): Promise<void> {
    if (plannedBatchApiCount === 0) {
      onNotify('请至少勾选 1 个榜单组合或题材分类', 'error');
      return;
    }
    setBatchLoading(true);
    setFetchError(null);
    setTrendFilter('');
    try {
      const res = await api.batchFetchFanqie({
        channels: batchChannels,
        rankTypes: batchRankTypes,
        categoryIds: batchCategoryIds,
        pagesPerSource: batchPagesPerSource,
        limitPerPage: 30,
        forceRefresh,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        onBatchResponseChange(res.data);
        onNotify(
          `全公开 API 聚合完成：调度 ${res.data.sourceReports.length} 个接口，去重收录 ${res.data.uniqueCount} 本（原始 ${res.data.rawTotalCount} 条）`,
          'success',
        );
      } else {
        setFetchError(res.error.message);
        onNotify(`批量聚合失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '批量聚合请求异常';
      setFetchError(message);
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setBatchLoading(false);
      }
    }
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (isEnterKey(event)) {
      event.preventDefault();
      if (radarMode === 'search') {
        handleSearchSubmit();
      } else if (radarMode === 'batch') {
        void handleRunBatchFetch(false);
      } else {
        handleSingleRefresh();
      }
    }
  }

  return {
    toggleBatchChannel,
    toggleBatchRank,
    toggleBatchCategory,
    applyBatchPreset,
    plannedBatchApiCount,
    handleRunBatchFetch,
    handleSearchKeyDown,
  };
}
