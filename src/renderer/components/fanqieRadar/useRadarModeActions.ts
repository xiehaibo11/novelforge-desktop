import { FANQIE_CATEGORIES } from '@shared/constants';
import type { FanqieChannel, FanqieFetchResponse, FanqieRankType } from '@shared/types';
import type { FanqieSingleFetch, RadarMode, RadarNotify, RadarViewState } from './types';

export interface ModeActions {
  readonly handleModeSwitch: (nextMode: RadarMode) => void;
  readonly handleChannelChange: (next: FanqieChannel) => void;
  readonly handleRankTypeChange: (next: FanqieRankType) => void;
  readonly handleSelectCategory: (catId: string, catChannel: 'male' | 'female') => void;
  readonly handleSearchSubmit: (targetQuery?: string) => void;
  readonly handleSingleRefresh: () => void;
  readonly handleLoadNextPage: () => void;
}

interface UseUseRadarModeActionsParams {
  readonly state: RadarViewState;
  readonly cachedResponse: FanqieFetchResponse | null;
  readonly onNotify: RadarNotify;
  readonly fetchSingleMode: FanqieSingleFetch;
}

export function useRadarModeActions({ state, cachedResponse, onNotify, fetchSingleMode }: UseUseRadarModeActionsParams): ModeActions {
  const { radarMode, channel, rankType, categoryGender, categoryId, pages, keyword, searchQuery, setRadarMode, setChannel, setRankType, setCategoryGender, setCategoryId, setSearchQuery, setTrendFilter, setFetchError } = state;
  function handleModeSwitch(nextMode: RadarMode): void {
    setRadarMode(nextMode);
    setTrendFilter('');
    setFetchError(null);
    if (nextMode === 'ranking') {
      void fetchSingleMode({
        mode: 'ranking',
        channel,
        rankType,
        categoryId,
        keyword,
        pages,
        offset: 0,
        forceRefresh: false,
      });
    } else if (nextMode === 'category') {
      const catMeta = FANQIE_CATEGORIES.find((c) => c.id === categoryId);
      const targetChannel: FanqieChannel = catMeta?.channel ?? categoryGender;
      void fetchSingleMode({
        mode: 'category',
        channel: targetChannel,
        rankType: 'read',
        categoryId,
        keyword,
        pages,
        offset: 0,
        forceRefresh: false,
      });
    } else if (nextMode === 'search') {
      void fetchSingleMode({
        mode: 'search',
        channel: 'male',
        rankType: 'read',
        categoryId,
        keyword: searchQuery.trim() || '穿书',
        pages: 1,
        offset: 0,
        forceRefresh: false,
      });
    }
  }

  function handleChannelChange(next: FanqieChannel): void {
    setChannel(next);
    setTrendFilter('');
    void fetchSingleMode({
      mode: 'ranking',
      channel: next,
      rankType,
      categoryId,
      keyword,
      pages,
      offset: 0,
      forceRefresh: false,
    });
  }

  function handleRankTypeChange(next: FanqieRankType): void {
    setRankType(next);
    setTrendFilter('');
    void fetchSingleMode({
      mode: 'ranking',
      channel,
      rankType: next,
      categoryId,
      keyword,
      pages,
      offset: 0,
      forceRefresh: false,
    });
  }

  function handleSelectCategory(catId: string, catChannel: 'male' | 'female'): void {
    setCategoryId(catId);
    setCategoryGender(catChannel);
    setTrendFilter('');
    void fetchSingleMode({
      mode: 'category',
      channel: catChannel,
      rankType: 'read',
      categoryId: catId,
      keyword,
      pages,
      offset: 0,
      forceRefresh: false,
    });
  }

  function handleSearchSubmit(targetQuery?: string): void {
    const q = (targetQuery ?? searchQuery).trim();
    if (!q) {
      onNotify('请输入搜索关键词', 'error');
      return;
    }
    if (targetQuery !== undefined) {
      setSearchQuery(targetQuery);
    }
    setTrendFilter('');
    void fetchSingleMode({
      mode: 'search',
      channel: 'male',
      rankType: 'read',
      categoryId,
      keyword: q,
      pages,
      offset: 0,
      forceRefresh: true,
    });
  }

  function handleSingleRefresh(): void {
    if (radarMode === 'search') {
      handleSearchSubmit();
      return;
    }
    if (radarMode === 'category') {
      const catMeta = FANQIE_CATEGORIES.find((c) => c.id === categoryId);
      void fetchSingleMode({
        mode: 'category',
        channel: catMeta?.channel ?? categoryGender,
        rankType: 'read',
        categoryId,
        keyword,
        pages,
        offset: 0,
        forceRefresh: true,
      });
      return;
    }
    void fetchSingleMode({
      mode: 'ranking',
      channel,
      rankType,
      categoryId,
      keyword,
      pages,
      offset: 0,
      forceRefresh: true,
    });
  }

  function handleLoadNextPage(): void {
    if (!cachedResponse || radarMode === 'batch') {
      return;
    }
    const nextOffset = cachedResponse.nextOffset ?? cachedResponse.books.length;
    const catMeta = FANQIE_CATEGORIES.find((c) => c.id === categoryId);
    void fetchSingleMode({
      mode: radarMode,
      channel: radarMode === 'category' ? catMeta?.channel ?? categoryGender : channel,
      rankType,
      categoryId,
      keyword: radarMode === 'search' ? searchQuery : keyword,
      pages: 1,
      offset: nextOffset,
      forceRefresh: true,
      append: true,
    });
  }

  return {
    handleModeSwitch,
    handleChannelChange,
    handleRankTypeChange,
    handleSelectCategory,
    handleSearchSubmit,
    handleSingleRefresh,
    handleLoadNextPage,
  };
}
