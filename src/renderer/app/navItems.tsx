import { WriterProgressText } from './SessionViews';
import { chapterMetrics } from './chapterMetrics';
import type { WriterStatus } from './sessionText';
import type { ReactElement, ReactNode } from 'react';
import { BookMarked, Clapperboard, GitMerge, Loader2, Radar, Rocket, SlidersHorizontal, Sparkles, Wand2 } from 'lucide-react';
import type { WorkspaceState } from '@shared/types';
import type { BackgroundStatus, NavTab } from './appTypes';

export interface NavItem {
  readonly id: NavTab;
  readonly label: string;
  readonly desc: ReactNode;
  readonly icon: ReactElement;
  readonly badge?: number;
}

export function buildNavItems(
  workspace: WorkspaceState,
  writerStatus: WriterStatus,
  writing: boolean,
  videoBgStatus: BackgroundStatus | null,
  polishLabel: string | null,
): ReadonlyArray<NavItem> {
  return [
    {
      id: 'project',
      label: '作品设定',
      desc: '脑洞、金手指与题材调性',
      icon: <Sparkles className="w-4 h-4" />,
    },
    {
      id: 'fanqie',
      label: '番茄热门雷达',
      desc: '榜单趋势与拆书',
      icon: <Radar className="w-4 h-4" />,
    },
    {
      id: 'fusion',
      label: '拆书与融书台',
      desc: '多书融合出蓝图',
      icon: <GitMerge className="w-4 h-4" />,
      badge: workspace.deconstructedBooks.length,
    },
    {
      id: 'writer',
      label: '章节写作工坊',
      desc: writing ? <>写作中 · <WriterProgressText status={writerStatus} /></> : '分章续写与设定集',
      icon: writing ? (
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
      ) : (
        <BookMarked className="w-4 h-4" />
      ),
      badge: workspace.chapters.length,
    },
    {
      id: 'deai',
      label: '去AI味与检测',
      desc: '量化评分与润色',
      icon: <Wand2 className="w-4 h-4" />,
    },
    {
      id: 'video',
      label: 'AI短剧视频工坊',
      desc: videoBgStatus?.active ? `制片中 · ${videoBgStatus.label}` : 'ComfyUI 一键成片',
      icon: videoBgStatus?.active ? (
        <Loader2 className="w-4 h-4 animate-spin text-cyber" />
      ) : (
        <Clapperboard className="w-4 h-4" />
      ),
      badge: workspace.dramaEpisodes.length || undefined,
    },
    {
      id: 'publish',
      label: '连载与发布中心',
      desc: polishLabel ?? '排期、官站登录与一键发布',
      icon: polishLabel ? <Loader2 className="w-4 h-4 animate-spin text-accent" /> : <Rocket className="w-4 h-4" />,
      badge: chapterMetrics(workspace.chapters).published || undefined,
    },
    {
      id: 'settings',
      label: '主题与接口设置',
      desc: '外观配色、LLM 与抓取',
      icon: <SlidersHorizontal className="w-4 h-4" />,
    },
  ];
}
