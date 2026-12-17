import type { CreateProjectRequest, FanqieBook, FanqieTrendStat } from '@shared/types';
import type { MarketInsightSummary, RadarViewState } from './types';

export interface TrendLaunch {
  readonly handleLaunchProjectFromTrend: () => Promise<void>;
}

interface UseUseTrendProjectLaunchParams {
  readonly state: RadarViewState;
  readonly onCreateProjectFromTrend: (req: CreateProjectRequest) => Promise<void>;
  readonly visibleBooks: FanqieBook[];
  readonly activeCategoryStats: FanqieTrendStat[];
  readonly activeTagStats: FanqieTrendStat[];
  readonly marketInsights: MarketInsightSummary | null;
}

export function useTrendProjectLaunch({ state, onCreateProjectFromTrend, visibleBooks, activeCategoryStats, activeTagStats, marketInsights }: UseUseTrendProjectLaunchParams): TrendLaunch {
  const { isMountedRef, setCreatingFromTrend } = state;
  async function handleLaunchProjectFromTrend(): Promise<void> {
    if (visibleBooks.length === 0) return;
    setCreatingFromTrend(true);
    try {
      const topCat = activeCategoryStats[0]?.name ?? visibleBooks[0].category ?? '脑洞热榜';
      const topTags = activeTagStats.slice(0, 4).map((t) => t.name);
      const topBook = visibleBooks[0];
      const topFormula = marketInsights?.topPatterns[0]?.label ?? '强反差开局';
      await onCreateProjectFromTrend({
        title: `《${topCat}爆款新作：开局逆转全场》`,
        subtitle: `基于番茄热榜趋势孵化 · ${topCat} · ${topFormula}`,
        premise: `紧贴当前番茄「${topCat}」热门风向（对标《${topBook.title.replace(/[《》]/g, '')}》的高能节奏与「${topFormula}」钩子），开篇 300 字内直入强冲突现场并亮出差异化金手指，靠高频反转与爽点闭环快速立住追读。`,
        goldenFinger: `适配「${topCat}」题材的可视化量化/先知外挂（即时结算收益、每 1–2 章必有爽点兑现）`,
        styles: topTags.length > 0 ? topTags : [topCat, '爽文', '反套路'],
        targetPlatform: 'fanqie',
      });
    } finally {
      if (isMountedRef.current) {
        setCreatingFromTrend(false);
      }
    }
  }

  return {
    handleLaunchProjectFromTrend,
  };
}
